import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { ASSISTANT_MESSAGES } from '../common/constants/assistant-messages';
import {
  ApiError,
  TimeoutError,
  UpstreamError,
} from '../common/errors/api-error';
import { formatIsoDate } from '../common/utils/date.utils';
import { getErrorMessage } from '../common/utils/error.utils';
import type { AppConfigService } from '../config/app-config.type';
import { McpToolsClient } from '../llm/mcp-tools.client';
import { sumTokenUsage } from '../llm/token-usage';
import {
  DEFAULT_CHAT_LANGUAGE,
  type ChatRequestDto,
} from './dto/chat-request.dto';
import { ActionSelectorService } from './services/action-selector.service';
import { ResponseComposerService } from './services/response-composer.service';
import { ToolExecutorService } from './services/tool-executor.service';
import { NO_TOOL_STRATEGY, type ChatResponse } from './types/chat.types';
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

  private runTurn(
    user: AuthenticatedUser,
    {
      message,
      history: rawHistory,
      timeZone,
      today: requestToday,
      language = DEFAULT_CHAT_LANGUAGE,
    }: ChatRequestDto,
    signal: AbortSignal,
  ): Promise<ChatResponse> {
    const today =
      requestToday ??
      formatIsoDate(new Date(), timeZone ?? this.defaultTimeZone);
    const history = toLangChainMessages(rawHistory);

    return this.mcpToolsClient.withTools(
      { accessToken: user.accessToken, today },
      async (tools) => {
        const selection = await this.actionSelector.selectAction({
          message,
          history,
          tools,
          today,
          language,
          signal,
        });

        // CU-63: no tool applies → fixed reply, and no second model call.
        if (!selection.toolCall) {
          return {
            answer: ASSISTANT_MESSAGES[language].NO_ACTION_AVAILABLE,
            strategy: NO_TOOL_STRATEGY,
            toolsUsed: [],
            usage: selection.usage,
          };
        }

        const result = await this.toolExecutor.execute(
          selection.toolCall,
          tools,
        );
        const composition = await this.responseComposer.compose({
          message,
          history,
          result,
          today,
          language,
          signal,
        });

        return {
          answer: composition.text,
          strategy: result.toolName,
          toolsUsed: [result.toolName],
          usage: sumTokenUsage(selection.usage, composition.usage),
        };
      },
    );
  }
}
