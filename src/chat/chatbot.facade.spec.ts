import type { StructuredToolInterface } from '@langchain/core/tools';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { ASSISTANT_MESSAGES } from '../common/constants/assistant-messages';
import {
  TimeoutError,
  UnauthenticatedError,
  UpstreamError,
} from '../common/errors/api-error';
import type { AppConfigService } from '../config/app-config.type';
import type { McpToolsClient } from '../llm/mcp-tools.client';
import { ChatbotFacade } from './chatbot.facade';
import type { ChatRequestDto } from './dto/chat-request.dto';
import type { ActionSelectorService } from './services/action-selector.service';
import type { CategoryCatalogService } from './services/category-catalog.service';
import type { ResponseComposerService } from './services/response-composer.service';
import type { ToolExecutorService } from './services/tool-executor.service';

const user: AuthenticatedUser = {
  sub: 'user-1',
  accessToken: 'token',
};
const tools = [{ name: 'get_balance' }] as StructuredToolInterface[];
const categories = [{ id: 1, name: 'Comida', appliesTo: 'expense' }];
const request: ChatRequestDto = {
  message: '¿Cuánto tengo?',
  history: [{ role: 'user', content: 'Hola' }],
  today: '2026-03-10',
};

function setup({ timeoutMs = 5_000 } = {}) {
  const mcpToolsClient = {
    withTools: jest.fn(
      (_context: unknown, run: (t: StructuredToolInterface[]) => unknown) =>
        run(tools),
    ),
  };
  const categoryCatalog = { load: jest.fn().mockResolvedValue(categories) };
  const actionSelector = { selectActions: jest.fn() };
  const toolExecutor = { execute: jest.fn() };
  const responseComposer = { compose: jest.fn() };
  const values: Record<string, unknown> = {
    APP_TIME_ZONE: 'America/Mexico_City',
    CHAT_TIMEOUT_MS: timeoutMs,
  };
  const config = { get: (key: string) => values[key] };

  const facade = new ChatbotFacade(
    mcpToolsClient as unknown as McpToolsClient,
    categoryCatalog as unknown as CategoryCatalogService,
    actionSelector as unknown as ActionSelectorService,
    toolExecutor as unknown as ToolExecutorService,
    responseComposer as unknown as ResponseComposerService,
    config as unknown as AppConfigService,
  );

  return {
    facade,
    mcpToolsClient,
    categoryCatalog,
    actionSelector,
    toolExecutor,
    responseComposer,
  };
}

describe('ChatbotFacade', () => {
  it.each([
    ['out_of_scope', ASSISTANT_MESSAGES.NO_ACTION_AVAILABLE],
    ['unsupported_action', ASSISTANT_MESSAGES.UNSUPPORTED_ACTION],
    ['regulated_advice', ASSISTANT_MESSAGES.REGULATED_ADVICE],
  ])(
    'answers %s with a fixed message, without the second call',
    async (noDataReason, answer) => {
      const { facade, actionSelector, toolExecutor, responseComposer } =
        setup();
      actionSelector.selectActions.mockResolvedValue({
        toolCalls: [],
        noDataReason,
        usage: { inputTokens: 120, outputTokens: 3 },
      });

      const response = await facade.processQuery(user, request);

      expect(response).toEqual({
        answer,
        strategy: 'none',
        toolsUsed: [],
        blocks: [],
        usage: { inputTokens: 120, outputTokens: 3 },
      });
      expect(toolExecutor.execute).not.toHaveBeenCalled();
      expect(responseComposer.compose).not.toHaveBeenCalled();
    },
  );

  it('lets the model write a greeting, without data', async () => {
    const { facade, actionSelector, responseComposer } = setup();
    actionSelector.selectActions.mockResolvedValue({
      toolCalls: [],
      noDataReason: 'conversation',
      usage: { inputTokens: 100, outputTokens: 5 },
    });
    responseComposer.compose.mockResolvedValue({
      text: '¡Hola! Soy Piggy.',
      usage: { inputTokens: 200, outputTokens: 10 },
    });

    const response = await facade.processQuery(user, request);

    expect(response).toMatchObject({
      answer: '¡Hola! Soy Piggy.',
      strategy: 'none',
      toolsUsed: [],
    });
    expect(responseComposer.compose).toHaveBeenCalledWith(
      expect.objectContaining({ results: [], noDataReason: 'conversation' }),
    );
  });

  it('runs several tools for one question and lists each once', async () => {
    const { facade, actionSelector, toolExecutor, responseComposer } = setup();
    actionSelector.selectActions.mockResolvedValue({
      toolCalls: [
        { name: 'get_month_summary', args: { month: '2026-02' } },
        { name: 'get_month_summary', args: { month: '2026-03' } },
        { name: 'list_cards', args: {} },
      ],
      noDataReason: 'out_of_scope',
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    toolExecutor.execute.mockImplementation(({ name }: { name: string }) =>
      Promise.resolve({ toolName: name, args: {}, output: '{}', isError: false }),
    );
    responseComposer.compose.mockResolvedValue({
      text: 'Listo.',
      usage: { inputTokens: 1, outputTokens: 1 },
    });

    const response = await facade.processQuery(user, request);

    expect(toolExecutor.execute).toHaveBeenCalledTimes(3);
    expect(response).toMatchObject({
      strategy: 'get_month_summary',
      toolsUsed: ['get_month_summary', 'list_cards'],
    });
  });

  it('runs the tool, composes the answer and sums the usage of both calls', async () => {
    const {
      facade,
      mcpToolsClient,
      categoryCatalog,
      actionSelector,
      toolExecutor,
      responseComposer,
    } = setup();
    const toolCall = { name: 'get_balance', args: {}, id: '1' };
    const result = {
      toolName: 'get_balance',
      args: {},
      output: '{"netWorth":10}',
      isError: false,
    };
    actionSelector.selectActions.mockResolvedValue({
      toolCalls: [toolCall],
      noDataReason: 'out_of_scope',
      usage: { inputTokens: 100, outputTokens: 20 },
    });
    toolExecutor.execute.mockResolvedValue(result);
    responseComposer.compose.mockResolvedValue({
      text: 'Tu patrimonio es de $10.00.',
      usage: { inputTokens: 300, outputTokens: 40 },
    });

    const response = await facade.processQuery(user, request);

    expect(response).toEqual({
      answer: 'Tu patrimonio es de $10.00.',
      strategy: 'get_balance',
      toolsUsed: ['get_balance'],
      blocks: [],
      usage: { inputTokens: 400, outputTokens: 60 },
    });
    expect(mcpToolsClient.withTools).toHaveBeenCalledWith(
      expect.objectContaining({ accessToken: 'token', today: '2026-03-10' }),
      expect.any(Function),
    );
    expect(categoryCatalog.load).toHaveBeenCalledWith('token');
    expect(actionSelector.selectActions).toHaveBeenCalledWith(
      expect.objectContaining({ categories }),
    );
    expect(toolExecutor.execute).toHaveBeenCalledWith(toolCall, tools);
    expect(responseComposer.compose).toHaveBeenCalledWith(
      expect.objectContaining({ results: [result], today: '2026-03-10' }),
    );
    const [{ history }] = actionSelector.selectActions.mock.calls[0] as [
      { history: { content: unknown }[] },
    ];
    expect(history.map((message) => message.content)).toEqual(['Hola']);
  });

  it('maps model failures to upstream_error', async () => {
    const { facade, actionSelector } = setup();
    actionSelector.selectActions.mockRejectedValue(new Error('OpenAI 500'));

    await expect(facade.processQuery(user, request)).rejects.toThrow(
      UpstreamError,
    );
  });

  it('keeps API errors raised by the tools', async () => {
    const { facade, actionSelector, toolExecutor } = setup();
    actionSelector.selectActions.mockResolvedValue({
      toolCalls: [{ name: 'get_balance', args: {} }],
      noDataReason: 'out_of_scope',
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    toolExecutor.execute.mockRejectedValue(new UnauthenticatedError());

    await expect(facade.processQuery(user, request)).rejects.toThrow(
      UnauthenticatedError,
    );
  });

  it('gives up with a timeout when the turn exceeds its budget', async () => {
    const { facade, actionSelector } = setup({ timeoutMs: 20 });
    actionSelector.selectActions.mockImplementation(
      ({ signal }: { signal: AbortSignal }) =>
        new Promise((_, reject) =>
          signal.addEventListener('abort', () =>
            reject(new Error('aborted')),
          ),
        ),
    );

    await expect(facade.processQuery(user, request)).rejects.toThrow(
      TimeoutError,
    );
  });
});
