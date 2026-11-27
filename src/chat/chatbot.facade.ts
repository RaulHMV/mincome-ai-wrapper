import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { BaseMessage } from '@langchain/core/messages';
import type { StructuredToolInterface } from '@langchain/core/tools';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { ASSISTANT_MESSAGES } from '../common/constants/assistant-messages';
import { formatIsoDate } from '../common/utils/date.utils';
import { getErrorMessage } from '../common/utils/error.utils';
import type { AppConfigService } from '../config/app-config.type';
import { ConversationsService } from '../conversations/conversations.service';
import { McpToolsClient } from '../llm/mcp-tools.client';
import { sumTokenUsage } from '../llm/token-usage';
import { QuotaService } from '../quota/quota.service';
import type { SendMessageDto } from './dto/send-message.dto';
import { ActionSelectorService } from './services/action-selector.service';
import { ResponseComposerService } from './services/response-composer.service';
import { ToolExecutorService } from './services/tool-executor.service';
import type { AssistantTurn, ChatReply } from './types/chat.types';
import { toLangChainMessages } from './utils/message-mapper';

const STRATEGY_MAX_LENGTH = 40;

interface PipelineInput {
  message: string;
  history: BaseMessage[];
  tools: StructuredToolInterface[];
  today: string;
}

/**
 * Facade over the whole assistant flow (CU-57):
 * quota → history → tool selection → MCP execution → answer → usage & persistence.
 */
@Injectable()
export class ChatbotFacade {
  private readonly logger = new Logger(ChatbotFacade.name);
  private readonly historyLimit: number;
  private readonly timeZone: string;

  constructor(
    private readonly quotaService: QuotaService,
    private readonly conversationsService: ConversationsService,
    private readonly mcpToolsClient: McpToolsClient,
    private readonly actionSelector: ActionSelectorService,
    private readonly toolExecutor: ToolExecutorService,
    private readonly responseComposer: ResponseComposerService,
    @Inject(ConfigService) config: AppConfigService,
  ) {
    this.historyLimit = config.get('CHAT_HISTORY_LIMIT', { infer: true });
    this.timeZone = config.get('APP_TIME_ZONE', { infer: true });
  }

  async processQuery(
    user: AuthenticatedUser,
    { message, conversationId: requestedConversationId }: SendMessageDto,
  ): Promise<ChatReply> {
    await this.quotaService.assertCanUseAssistant(user);

    const conversationId =
      await this.conversationsService.resolveConversationId(
        user,
        message,
        requestedConversationId,
      );
    const storedHistory = await this.conversationsService.getRecentHistory(
      user,
      conversationId,
      this.historyLimit,
    );

    const turn = await this.mcpToolsClient.withTools(
      user.accessToken,
      (tools) =>
        this.runPipeline({
          message,
          history: toLangChainMessages(storedHistory),
          tools,
          today: formatIsoDate(new Date(), this.timeZone),
        }),
    );

    await this.recordTurn(user, conversationId, message, turn);

    return {
      ...turn,
      conversationId,
      disclaimer: ASSISTANT_MESSAGES.DISCLAIMER,
    };
  }

  private async runPipeline(input: PipelineInput): Promise<AssistantTurn> {
    const selection = await this.actionSelector.selectActions(input);

    // CU-63: no tool applies → fixed reply, and no second model call.
    if (selection.toolCalls.length === 0) {
      return {
        reply: ASSISTANT_MESSAGES.NO_ACTION_AVAILABLE,
        toolsUsed: [],
        isFallback: true,
        usage: selection.usage,
      };
    }

    const results = await this.toolExecutor.execute(
      selection.toolCalls,
      input.tools,
    );
    const composition = await this.responseComposer.compose({
      ...input,
      results,
    });

    return {
      reply: composition.text,
      toolsUsed: results.map((result) => result.toolName),
      isFallback: false,
      usage: sumTokenUsage(selection.usage, composition.usage),
    };
  }

  /** CU-62 and history. Failures are logged, not surfaced: the user already has an answer. */
  private async recordTurn(
    user: AuthenticatedUser,
    conversationId: string,
    message: string,
    turn: AssistantTurn,
  ): Promise<void> {
    const results = await Promise.allSettled([
      this.quotaService.recordUsage(user, { queries: 1, ...turn.usage }),
      this.conversationsService.appendMessages(user, conversationId, [
        { role: 'user', content: message },
        {
          role: 'assistant',
          content: turn.reply,
          strategyUsed:
            turn.toolsUsed.join(',').slice(0, STRATEGY_MAX_LENGTH) || null,
          ...turn.usage,
        },
      ]),
    ]);

    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.error(
          `Failed to record chat turn for conversation ${conversationId}: ${getErrorMessage(result.reason)}`,
        );
      }
    }
  }
}
