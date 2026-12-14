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
import { buildActionSelectionPrompt } from '../llm/prompts/action-selection.prompt';
import { buildResponseCompositionPrompt } from '../llm/prompts/response-composition.prompt';
import { ChatbotFacade } from './chatbot.facade';
import { chatRequestSchema, type ChatRequestDto } from './dto/chat-request.dto';
import type { ActionSelectorService } from './services/action-selector.service';
import type { ResponseComposerService } from './services/response-composer.service';
import type { ToolExecutorService } from './services/tool-executor.service';

const user: AuthenticatedUser = {
  sub: 'user-1',
  username: 'ana',
  accessToken: 'token',
};
const tools = [{ name: 'get_balance' }] as StructuredToolInterface[];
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
  const actionSelector = { selectAction: jest.fn() };
  const toolExecutor = { execute: jest.fn() };
  const responseComposer = { compose: jest.fn() };
  const values: Record<string, unknown> = {
    APP_TIME_ZONE: 'America/Mexico_City',
    CHAT_TIMEOUT_MS: timeoutMs,
  };
  const config = { get: (key: string) => values[key] };

  const facade = new ChatbotFacade(
    mcpToolsClient as unknown as McpToolsClient,
    actionSelector as unknown as ActionSelectorService,
    toolExecutor as unknown as ToolExecutorService,
    responseComposer as unknown as ResponseComposerService,
    config as unknown as AppConfigService,
  );

  return {
    facade,
    mcpToolsClient,
    actionSelector,
    toolExecutor,
    responseComposer,
  };
}

describe('ChatbotFacade', () => {
  it('answers with the fixed message and skips the second call when no tool applies', async () => {
    const { facade, actionSelector, toolExecutor, responseComposer } = setup();
    actionSelector.selectAction.mockResolvedValue({
      toolCall: null,
      usage: { inputTokens: 120, outputTokens: 3 },
    });

    const response = await facade.processQuery(user, request);

    expect(response).toEqual({
      answer: ASSISTANT_MESSAGES.es.NO_ACTION_AVAILABLE,
      strategy: 'none',
      toolsUsed: [],
      usage: { inputTokens: 120, outputTokens: 3 },
    });
    expect(actionSelector.selectAction).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'es' }),
    );
    expect(toolExecutor.execute).not.toHaveBeenCalled();
    expect(responseComposer.compose).not.toHaveBeenCalled();
  });

  it('answers in English when language is "en" and no tool applies', async () => {
    const { facade, actionSelector, toolExecutor, responseComposer } = setup();
    actionSelector.selectAction.mockResolvedValue({
      toolCall: null,
      usage: { inputTokens: 120, outputTokens: 3 },
    });

    const response = await facade.processQuery(user, {
      ...request,
      message: 'What is the weather?',
      language: 'en',
    });

    expect(response).toEqual({
      answer: ASSISTANT_MESSAGES.en.NO_ACTION_AVAILABLE,
      strategy: 'none',
      toolsUsed: [],
      usage: { inputTokens: 120, outputTokens: 3 },
    });
    expect(actionSelector.selectAction).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'en' }),
    );
    expect(toolExecutor.execute).not.toHaveBeenCalled();
    expect(responseComposer.compose).not.toHaveBeenCalled();
  });

  it('runs the tool, composes the answer and sums the usage of both calls', async () => {
    const { facade, mcpToolsClient, actionSelector, toolExecutor, responseComposer } =
      setup();
    const toolCall = { name: 'get_balance', args: {}, id: '1' };
    const result = {
      toolName: 'get_balance',
      args: {},
      output: '{"netWorth":10}',
      isError: false,
    };
    actionSelector.selectAction.mockResolvedValue({
      toolCall,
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
      usage: { inputTokens: 400, outputTokens: 60 },
    });
    expect(mcpToolsClient.withTools).toHaveBeenCalledWith(
      { accessToken: 'token', today: '2026-03-10' },
      expect.any(Function),
    );
    expect(toolExecutor.execute).toHaveBeenCalledWith(toolCall, tools);
    expect(responseComposer.compose).toHaveBeenCalledWith(
      expect.objectContaining({ result, today: '2026-03-10', language: 'es' }),
    );
    const [{ history }] = actionSelector.selectAction.mock.calls[0] as [
      { history: { content: unknown }[] },
    ];
    expect(history.map((message) => message.content)).toEqual(['Hola']);
  });

  it('forwards language "en" to action selector and response composer', async () => {
    const { facade, actionSelector, toolExecutor, responseComposer } = setup();
    const toolCall = { name: 'get_balance', args: {}, id: '1' };
    const result = {
      toolName: 'get_balance',
      args: {},
      output: '{"netWorth":10}',
      isError: false,
    };
    actionSelector.selectAction.mockResolvedValue({
      toolCall,
      usage: { inputTokens: 100, outputTokens: 20 },
    });
    toolExecutor.execute.mockResolvedValue(result);
    responseComposer.compose.mockResolvedValue({
      text: 'Your net worth is $10.00.',
      usage: { inputTokens: 300, outputTokens: 40 },
    });

    const response = await facade.processQuery(user, {
      ...request,
      message: 'How much do I have?',
      language: 'en',
    });

    expect(response.answer).toBe('Your net worth is $10.00.');
    expect(actionSelector.selectAction).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'en' }),
    );
    expect(responseComposer.compose).toHaveBeenCalledWith(
      expect.objectContaining({ result, today: '2026-03-10', language: 'en' }),
    );
  });

  it('maps model failures to upstream_error', async () => {
    const { facade, actionSelector } = setup();
    actionSelector.selectAction.mockRejectedValue(new Error('OpenAI 500'));

    await expect(facade.processQuery(user, request)).rejects.toThrow(
      UpstreamError,
    );
  });

  it('keeps API errors raised by the tools', async () => {
    const { facade, actionSelector, toolExecutor } = setup();
    actionSelector.selectAction.mockResolvedValue({
      toolCall: { name: 'get_balance', args: {} },
      usage: { inputTokens: 1, outputTokens: 1 },
    });
    toolExecutor.execute.mockRejectedValue(new UnauthenticatedError());

    await expect(facade.processQuery(user, request)).rejects.toThrow(
      UnauthenticatedError,
    );
  });

  it('gives up with a timeout when the turn exceeds its budget', async () => {
    const { facade, actionSelector } = setup({ timeoutMs: 20 });
    actionSelector.selectAction.mockImplementation(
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

describe('chatRequestSchema and localized prompts', () => {
  it('accepts optional language ("es" | "en") and rejects unsupported values', () => {
    expect(chatRequestSchema.safeParse({ message: 'Hi' }).success).toBe(true);
    expect(
      chatRequestSchema.safeParse({ message: 'Hi', language: 'en' }).success,
    ).toBe(true);
    expect(
      chatRequestSchema.safeParse({ message: 'Hola', language: 'es' }).success,
    ).toBe(true);
    expect(
      chatRequestSchema.safeParse({ message: 'Bonjour', language: 'fr' })
        .success,
    ).toBe(false);
  });

  it('builds Spanish and English prompts according to language', () => {
    expect(buildActionSelectionPrompt('2026-03-10', 'en')).toContain(
      'Always respond in English',
    );
    expect(buildResponseCompositionPrompt('2026-03-10', 'en')).toContain(
      'Write the reply to the user in English',
    );
    expect(buildActionSelectionPrompt('2026-03-10', 'es')).toContain(
      'Responde siempre en español',
    );
    expect(buildResponseCompositionPrompt('2026-03-10', 'es')).toContain(
      'Redacta la respuesta al usuario en español',
    );
  });
});
