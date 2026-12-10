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
    today: '2026-03-10',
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
    const searchMovements = jest
      .fn()
      .mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
    const client = await connect({ searchMovements });

    await client.callTool({
      name: 'search_movements',
      arguments: { kind: ['expense'] },
    });

    expect(searchMovements).toHaveBeenCalledWith('user-token', {
      kind: ['expense'],
      page: 1,
      pageSize: 10,
    });
  });

  it('returns backend failures as tool errors without internal details', async () => {
    const getBalanceSummary = jest
      .fn()
      .mockRejectedValue(
        new BackendRequestError(500, '/balances/summary', 'stack trace'),
      );
    const listAccounts = jest.fn().mockResolvedValue([]);
    const client = await connect({ getBalanceSummary, listAccounts });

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

  it('passes on why the backend rejected the request so the model can explain it', async () => {
    const projectBalance = jest.fn().mockRejectedValue(
      new BackendRequestError(422, '/balance-projections', {
        error: {
          code: 'validation_error',
          message: 'Revisa los campos marcados.',
          fields: { date: 'Máximo un año a partir de hoy' },
        },
      }),
    );
    const client = await connect({ projectBalance });

    const result = await client.callTool({
      name: 'project_balance',
      arguments: { date: '2030-03-01' },
    });

    expect(result.isError).toBe(true);
    expect(JSON.parse(textOf(result))).toEqual({
      error: 'backend_request_failed',
      status: 422,
      message: 'Revisa los campos marcados.',
      fields: { date: 'Máximo un año a partir de hoy' },
    });
  });
});
