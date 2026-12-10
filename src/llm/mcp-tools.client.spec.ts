import type { ToolCall } from '@langchain/core/messages';
import {
  UnauthenticatedError,
  UpstreamError,
} from '../common/errors/api-error';
import { BackendRequestError } from '../common/errors/backend-request.error';
import type { AppConfigService } from '../config/app-config.type';
import type { FinanceApi } from '../finance/finance.api';
import { ToolExecutorService } from '../chat/services/tool-executor.service';
import { McpToolsClient } from './mcp-tools.client';

const config = { get: () => 12_000 } as unknown as AppConfigService;
const context = { accessToken: 'user-token', today: '2026-03-10' };

function call(name: string, args: Record<string, unknown> = {}): ToolCall {
  return { name, args, id: 'call-1', type: 'tool_call' };
}

/** LangChain MCP adapter ⇄ our MCP server through the in-memory transport. */
describe('McpToolsClient', () => {
  it("loads the tools and runs them with the user's token", async () => {
    const getBalanceSummary = jest.fn().mockResolvedValue({ netWorth: 42 });
    const client = new McpToolsClient({
      getBalanceSummary,
    } as unknown as FinanceApi);

    const output = await client.withTools(context, async (tools) => {
      expect(tools.map((tool) => tool.name)).toContain('recommend_card');
      const getBalance = tools.find((tool) => tool.name === 'get_balance');
      return getBalance?.invoke({ date: '2026-03-01' });
    });

    expect(getBalanceSummary).toHaveBeenCalledWith('user-token', '2026-03-01');
    expect(JSON.stringify(output)).toContain('42');
  });

  it('hands over what each tool leaves for the user to see', async () => {
    const projection = { date: '2026-03-31', projectedFreeBalance: 10 };
    const client = new McpToolsClient({
      projectBalance: jest.fn().mockResolvedValue(projection),
    } as unknown as FinanceApi);
    const onBlock = jest.fn();

    await client.withTools({ ...context, onBlock }, async (tools) =>
      tools
        .find((tool) => tool.name === 'project_balance')
        ?.invoke({ date: '2026-03-31' }),
    );

    expect(onBlock.mock.calls).toEqual([
      [{ type: 'balanceProjection', data: projection }],
    ]);
  });

  describe('with ToolExecutorService', () => {
    const executor = new ToolExecutorService(config);

    function run(financeApi: Partial<FinanceApi>, toolCall: ToolCall) {
      const client = new McpToolsClient(financeApi as FinanceApi);
      return client.withTools(context, (tools) =>
        executor.execute(toolCall, tools),
      );
    }

    it('maps a backend 401 to unauthenticated', async () => {
      const listCards = jest
        .fn()
        .mockRejectedValue(new BackendRequestError(401, '/cards'));

      await expect(run({ listCards }, call('list_cards'))).rejects.toThrow(
        UnauthenticatedError,
      );
    });

    it('maps a backend 5xx or network failure to upstream_error', async () => {
      const failing = [
        new BackendRequestError(503, '/cards'),
        new TypeError('fetch failed'),
      ];

      for (const error of failing) {
        const listCards = jest.fn().mockRejectedValue(error);
        await expect(run({ listCards }, call('list_cards'))).rejects.toThrow(
          UpstreamError,
        );
      }
    });

    it('passes a backend 4xx to the composer as a tool error', async () => {
      const listPockets = jest
        .fn()
        .mockRejectedValue(new BackendRequestError(404, '/pockets'));

      const result = await run({ listPockets }, call('list_pockets'));

      expect(result).toMatchObject({ toolName: 'list_pockets', isError: true });
      expect(JSON.parse(result.output)).toEqual({
        error: 'backend_request_failed',
        status: 404,
      });
    });

    it.each([19.99, 1250.55, 0.07, 0])(
      'accepts %d as an amount',
      async (extraExpense) => {
        const projectBalance = jest.fn().mockResolvedValue({});

        const result = await run(
          { projectBalance },
          call('project_balance', { date: '2026-03-31', extraExpense }),
        );

        expect(result.isError).toBe(false);
        expect(projectBalance).toHaveBeenCalledWith('user-token', {
          date: '2026-03-31',
          extraExpense,
        });
      },
    );

    it('reports invalid arguments as a tool error', async () => {
      const result = await run(
        {},
        call('list_budget_status', { month: 'marzo' }),
      );

      expect(result.isError).toBe(true);
    });
  });
});
