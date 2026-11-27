import type { StructuredToolInterface } from '@langchain/core/tools';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { ASSISTANT_MESSAGES } from '../common/constants/assistant-messages';
import { QuotaExceededException } from '../common/errors/assistant.exceptions';
import type { AppConfigService } from '../config/app-config.type';
import type { ConversationsService } from '../conversations/conversations.service';
import type { McpToolsClient } from '../llm/mcp-tools.client';
import type { QuotaService } from '../quota/quota.service';
import { ChatbotFacade } from './chatbot.facade';
import type { ActionSelectorService } from './services/action-selector.service';
import type { ResponseComposerService } from './services/response-composer.service';
import type { ToolExecutorService } from './services/tool-executor.service';

const user: AuthenticatedUser = {
  sub: 'user-1',
  username: 'ana',
  groups: ['premium'],
  accessToken: 'token',
};
const conversationId = '0b6f1f7e-2f1c-4c55-9a43-0f3b8f0f2a10';
const tools = [{ name: 'get_balance' }] as StructuredToolInterface[];

function setup() {
  const quotaService = {
    assertCanUseAssistant: jest.fn().mockResolvedValue(undefined),
    recordUsage: jest.fn().mockResolvedValue(undefined),
  };
  const conversationsService = {
    resolveConversationId: jest.fn().mockResolvedValue(conversationId),
    getRecentHistory: jest.fn().mockResolvedValue([]),
    appendMessages: jest.fn().mockResolvedValue(undefined),
  };
  const mcpToolsClient = {
    withTools: jest.fn(
      (_token: string, run: (t: StructuredToolInterface[]) => unknown) =>
        run(tools),
    ),
  };
  const actionSelector = { selectActions: jest.fn() };
  const toolExecutor = { execute: jest.fn() };
  const responseComposer = { compose: jest.fn() };
  const config = {
    get: (key: string) =>
      key === 'CHAT_HISTORY_LIMIT' ? 10 : 'America/Mexico_City',
  };

  const facade = new ChatbotFacade(
    quotaService as unknown as QuotaService,
    conversationsService as unknown as ConversationsService,
    mcpToolsClient as unknown as McpToolsClient,
    actionSelector as unknown as ActionSelectorService,
    toolExecutor as unknown as ToolExecutorService,
    responseComposer as unknown as ResponseComposerService,
    config as unknown as AppConfigService,
  );

  return {
    facade,
    quotaService,
    conversationsService,
    actionSelector,
    toolExecutor,
    responseComposer,
  };
}

describe('ChatbotFacade.processQuery', () => {
  it('returns the fixed reply without a second model call when no tool applies', async () => {
    const mocks = setup();
    mocks.actionSelector.selectActions.mockResolvedValue({
      toolCalls: [],
      usage: { inputTokens: 50, outputTokens: 5 },
    });

    const reply = await mocks.facade.processQuery(user, {
      message: '¿Quién ganó el partido?',
    });

    expect(reply).toMatchObject({
      reply: ASSISTANT_MESSAGES.NO_ACTION_AVAILABLE,
      isFallback: true,
      conversationId,
      disclaimer: ASSISTANT_MESSAGES.DISCLAIMER,
    });
    expect(mocks.toolExecutor.execute).not.toHaveBeenCalled();
    expect(mocks.responseComposer.compose).not.toHaveBeenCalled();
    expect(mocks.quotaService.recordUsage).toHaveBeenCalledWith(user, {
      queries: 1,
      inputTokens: 50,
      outputTokens: 5,
    });
  });

  it('runs the tools and composes the answer from their results', async () => {
    const mocks = setup();
    const toolCalls = [{ name: 'get_balance', args: { period: 'month' } }];
    const results = [
      {
        toolName: 'get_balance',
        args: { period: 'month' },
        output: '{"totalBalance":1200}',
        isError: false,
      },
    ];
    mocks.actionSelector.selectActions.mockResolvedValue({
      toolCalls,
      usage: { inputTokens: 100, outputTokens: 10 },
    });
    mocks.toolExecutor.execute.mockResolvedValue(results);
    mocks.responseComposer.compose.mockResolvedValue({
      text: 'Tu saldo es de $1,200.',
      usage: { inputTokens: 200, outputTokens: 20 },
    });

    const reply = await mocks.facade.processQuery(user, {
      message: '¿Cuánto tengo?',
      conversationId,
    });

    expect(mocks.toolExecutor.execute).toHaveBeenCalledWith(toolCalls, tools);
    expect(mocks.responseComposer.compose).toHaveBeenCalledWith(
      expect.objectContaining({ message: '¿Cuánto tengo?', results }),
    );
    expect(reply).toMatchObject({
      reply: 'Tu saldo es de $1,200.',
      toolsUsed: ['get_balance'],
      isFallback: false,
      usage: { inputTokens: 300, outputTokens: 30 },
    });
    expect(mocks.conversationsService.appendMessages).toHaveBeenCalledWith(
      user,
      conversationId,
      [
        { role: 'user', content: '¿Cuánto tengo?' },
        expect.objectContaining({
          role: 'assistant',
          strategyUsed: 'get_balance',
        }),
      ],
    );
  });

  it('still answers when persisting the turn fails', async () => {
    const mocks = setup();
    mocks.actionSelector.selectActions.mockResolvedValue({
      toolCalls: [],
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    mocks.conversationsService.appendMessages.mockRejectedValue(
      new Error('backend down'),
    );

    await expect(
      mocks.facade.processQuery(user, { message: 'hola' }),
    ).resolves.toMatchObject({ isFallback: true });
  });

  it('stops before calling the model when the quota is exhausted', async () => {
    const mocks = setup();
    mocks.quotaService.assertCanUseAssistant.mockRejectedValue(
      new QuotaExceededException(),
    );

    await expect(
      mocks.facade.processQuery(user, { message: 'hola' }),
    ).rejects.toBeInstanceOf(QuotaExceededException);
    expect(mocks.actionSelector.selectActions).not.toHaveBeenCalled();
    expect(mocks.quotaService.recordUsage).not.toHaveBeenCalled();
  });
});
