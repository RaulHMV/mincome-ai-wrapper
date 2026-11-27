import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { BackendRequestError } from '../common/errors/backend-request.error';
import type { FinanceApi } from '../finance/finance.api';
import { createMcpServer } from './mcp-server.factory';
import { FINANCIAL_TOOLS } from './tools';

async function connect(financeApi: Partial<FinanceApi>): Promise<Client> {
  const server = createMcpServer({
    financeApi: financeApi as FinanceApi,
    accessToken: 'user-token',
  });
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return client;
}

function textOf(result: Awaited<ReturnType<Client['callTool']>>): string {
  const [first] = (result as CallToolResult).content;
  return first?.type === 'text' ? first.text : '';
}

describe('createMcpServer', () => {
  it('exposes every financial tool', async () => {
    const client = await connect({});

    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name).sort()).toEqual(
      FINANCIAL_TOOLS.map((tool) => tool.name).sort(),
    );
  });

  it("calls the backend with the user's token and applies schema defaults", async () => {
    const getBalanceSummary = jest.fn().mockResolvedValue({ totalBalance: 10 });
    const client = await connect({ getBalanceSummary });

    const result = await client.callTool({
      name: 'get_balance',
      arguments: {},
    });

    expect(getBalanceSummary).toHaveBeenCalledWith('user-token', 'month');
    expect(JSON.parse(textOf(result))).toEqual({ totalBalance: 10 });
  });

  it('returns backend failures as tool errors without internal details', async () => {
    const getBalanceSummary = jest
      .fn()
      .mockRejectedValue(
        new BackendRequestError(500, '/dashboard/summary', 'stack trace'),
      );
    const client = await connect({ getBalanceSummary });

    const result = await client.callTool({
      name: 'get_balance',
      arguments: {},
    });

    expect(result.isError).toBe(true);
    expect(JSON.parse(textOf(result))).toEqual({
      error: 'backend_request_failed',
      status: 500,
    });
  });
});
