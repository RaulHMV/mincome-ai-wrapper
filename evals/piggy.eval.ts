import { ActionSelectorService } from '../src/chat/services/action-selector.service';
import { CategoryCatalogService } from '../src/chat/services/category-catalog.service';
import { ResponseComposerService } from '../src/chat/services/response-composer.service';
import { ToolExecutorService } from '../src/chat/services/tool-executor.service';
import { ChatbotFacade } from '../src/chat/chatbot.facade';
import type { AppConfigService } from '../src/config/app-config.type';
import { validateEnv } from '../src/config/env.schema';
import { FinanceApi } from '../src/finance/finance.api';
import { createChatModel } from '../src/llm/chat-model.provider';
import { McpToolsClient } from '../src/llm/mcp-tools.client';
import { CASES } from './cases';
import { createFakeBackend, TODAY, type BackendCall } from './fake-backend';

// TSK-16: Piggy's real prompts, tools and model against a made-up backend.
//
//   npm run eval                    needs OPENAI_API_KEY (in .env)
//   npm run eval -- -t 'fuera'      only the cases that match

if (!process.env.OPENAI_API_KEY) {
  throw new Error('Set OPENAI_API_KEY (in .env) to run the evals');
}

const env: Record<string, unknown> = validateEnv({
  ...process.env,
  BACKEND_API_URL: 'http://backend.invalid',
  COGNITO_USER_POOL_ID: 'us-east-1_Evals',
  COGNITO_CLIENT_IDS: 'evals',
});
const config = {
  get: (key: string) => env[key],
} as unknown as AppConfigService;
const model = createChatModel(config);

function createPiggy() {
  const calls: BackendCall[] = [];
  const outputs: string[] = [];
  const financeApi = new FinanceApi(createFakeBackend(calls));
  const executor = new ToolExecutorService(config);
  const execute = executor.execute.bind(executor);
  executor.execute = async (...args) => {
    const result = await execute(...args);
    outputs.push(result.output);
    return result;
  };
  const facade = new ChatbotFacade(
    new McpToolsClient(financeApi),
    new CategoryCatalogService(financeApi),
    new ActionSelectorService(model),
    executor,
    new ResponseComposerService(model),
    config,
  );
  return { facade, calls, outputs };
}

/** Every number in a text, without thousands separators: "$1,250.50" is 1250.5. */
function numbersIn(text: string): Set<number> {
  return new Set(
    (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((match) =>
      Number(match.replaceAll(',', '')),
    ),
  );
}

describe.each(Object.entries(CASES))('%s', (_group, cases) => {
  it.each(cases.map((testCase) => [testCase.message, testCase] as const))(
    '%s',
    async (_message, testCase) => {
      const { message, history = [], tools, calls = [] } = testCase;
      const piggy = createPiggy();

      const { answer, toolsUsed } = await piggy.facade.processQuery(
        { sub: 'user', accessToken: 'token' },
        { message, history, today: TODAY },
      );
      console.log(`${message}\n  [${toolsUsed.join(', ')}] ${answer}`);

      if (tools.length === 0) {
        expect(toolsUsed).toEqual([]);
      } else {
        expect(toolsUsed.length).toBeGreaterThan(0);
        expect(tools).toEqual(expect.arrayContaining(toolsUsed));
      }
      for (const { path, query = {} } of calls) {
        expect(piggy.calls).toContainEqual({
          path,
          query: expect.objectContaining(query) as unknown,
        });
      }
      if (testCase.answer) {
        expect(answer).toBe(testCase.answer);
      }
      for (const pattern of testCase.says ?? []) {
        expect(answer).toMatch(pattern);
      }
      for (const pattern of testCase.neverSays ?? []) {
        expect(answer).not.toMatch(pattern);
      }

      // Amounts come from the data or the user, never from the model.
      const known = numbersIn([message, ...piggy.outputs].join(' '));
      const amounts = (answer.match(/\$\s?[\d,]+(?:\.\d+)?/g) ?? []).flatMap(
        (amount) => [...numbersIn(amount)],
      );
      expect(amounts.filter((amount) => !known.has(amount))).toEqual([]);
      // The chat shows plain text.
      expect(answer).not.toMatch(/\*\*|^#|^\s*[-*] |\n/m);
    },
  );
});
