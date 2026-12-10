import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import {
  ApiError,
  TimeoutError,
  UpstreamError,
} from '../common/errors/api-error';
import { formatIsoDate } from '../common/utils/date.utils';
import { getErrorMessage } from '../common/utils/error.utils';
import type { AppConfigService } from '../config/app-config.type';
import type { Block } from '../mcp/blocks';
import { McpToolsClient } from '../llm/mcp-tools.client';
import { sumTokenUsage } from '../llm/token-usage';
import type { ChatRequestDto } from './dto/chat-request.dto';
import { FIXED_REPLIES } from './no-data.tool';
import { ActionSelectorService } from './services/action-selector.service';
import { CategoryCatalogService } from './services/category-catalog.service';
import { ResponseComposerService } from './services/response-composer.service';
import { ToolExecutorService } from './services/tool-executor.service';
import {
  NO_TOOL_STRATEGY,
  type ChatResponse,
  type ToolExecutionResult,
} from './types/chat.types';
import { toLangChainMessages } from './utils/message-mapper';

/**
 * Facade over one assistant turn (CU-57): the backend already checked premium
 * and quota and owns the conversation, so this is only
 * tool selection → MCP execution → answer, within a fixed time budget.
 */
@Injectable()
export class ChatbotFacade {
  private readonly logger = new Logger(ChatbotFacade.name);
  private readonly defaultTimeZone: string;
  private readonly timeoutMs: number;

  constructor(
    private readonly mcpToolsClient: McpToolsClient,
    private readonly categoryCatalog: CategoryCatalogService,
    private readonly actionSelector: ActionSelectorService,
    private readonly toolExecutor: ToolExecutorService,
    private readonly responseComposer: ResponseComposerService,
    @Inject(ConfigService) config: AppConfigService,
  ) {
    this.defaultTimeZone = config.get('APP_TIME_ZONE', { infer: true });
    this.timeoutMs = config.get('CHAT_TIMEOUT_MS', { infer: true });
  }

  async processQuery(
    user: AuthenticatedUser,
    request: ChatRequestDto,
  ): Promise<ChatResponse> {
    const controller = new AbortController();
    let timer: NodeJS.Timeout | undefined;
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new TimeoutError());
      }, this.timeoutMs);
    });

    try {
      return await Promise.race([
        this.runTurn(user, request, controller.signal),
        deadline,
      ]);
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      if (controller.signal.aborted) {
        throw new TimeoutError();
      }
      this.logger.error(`Chat turn failed: ${getErrorMessage(error)}`);
      throw new UpstreamError();
    } finally {
      clearTimeout(timer);
    }
  }

  private async runTurn(
    user: AuthenticatedUser,
    { message, history: rawHistory, timeZone, today: requestToday }: ChatRequestDto,
    signal: AbortSignal,
  ): Promise<ChatResponse> {
    const today =
      requestToday ??
      formatIsoDate(new Date(), timeZone ?? this.defaultTimeZone);
    const history = toLangChainMessages(rawHistory);
    const categories = await this.categoryCatalog.load(user.accessToken);

    const blocks: Block[] = [];

    return this.mcpToolsClient.withTools(
      {
        accessToken: user.accessToken,
        today,
        onBlock: (block) => blocks.push(block),
      },
      async (tools) => {
        const selection = await this.actionSelector.selectActions({
          message,
          history,
          tools,
          categories,
          today,
          signal,
        });
        const { toolCalls, noDataReason } = selection;

        // CU-63: out of scope → fixed reply, and no second model call.
        const fixedReply = FIXED_REPLIES[noDataReason];
        if (toolCalls.length === 0 && fixedReply) {
          return {
            answer: fixedReply,
            strategy: NO_TOOL_STRATEGY,
            toolsUsed: [],
            blocks: [],
            usage: selection.usage,
          };
        }

        // One at a time: the blocks keep the order of the calls.
        const results: ToolExecutionResult[] = [];
        for (const call of toolCalls) {
          results.push(await this.toolExecutor.execute(call, tools));
        }
        const composition = await this.responseComposer.compose({
          message,
          history,
          results,
          noDataReason,
          today,
          signal,
        });
        const toolsUsed = [...new Set(results.map(({ toolName }) => toolName))];

        return {
          answer: composition.text,
          strategy: toolsUsed[0] ?? NO_TOOL_STRATEGY,
          toolsUsed,
          blocks,
          usage: sumTokenUsage(selection.usage, composition.usage),
        };
      },
    );
  }
}
