import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { BackendRequestError } from '../../common/errors/backend-request.error';
import type { FinanceApi } from '../../finance/finance.api';
import type { AccountDto, CategoryDto } from '../../finance/finance.types';
import { createMcpServer } from '../mcp-server.factory';

const CATEGORIES: CategoryDto[] = [
  { id: 1, name: 'Comida', icon: null, appliesTo: 'expense', isActive: true },
];
const ACCOUNTS = [
  { id: 'cash-1', name: 'Efectivo', type: 'cash', isActive: true, cards: [] },
] as AccountDto[];
const CREATED = {
  id: 'tx-1',
  type: 'expense',
  amount: 250,
  concept: 'Tacos',
  category: { id: 1, name: 'Comida', icon: null },
  paymentMethod: 'cash',
  date: '2026-03-10',
  alertLevel: 'warning',
};

function setUp(overrides: Partial<Record<keyof FinanceApi, jest.Mock>> = {}) {
  const financeApi = {
    listCategories: jest.fn().mockResolvedValue(CATEGORIES),
    listAccounts: jest.fn().mockResolvedValue(ACCOUNTS),
    createTransaction: jest.fn().mockResolvedValue(CREATED),
    ...overrides,
  };
  return { financeApi };
}

async function call(
  financeApi: object,
  args: Record<string, unknown>,
): Promise<{ result: CallToolResult; body: unknown; client: Client }> {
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
  const result = (await client.callTool({
    name: 'create_transaction',
    arguments: args,
  })) as CallToolResult;
  const [first] = result.content;
  return {
    result,
    body: first?.type === 'text' ? parseOrText(first.text) : null,
    client,
  };
}

/** Our tools answer JSON; the MCP SDK answers plain text when the input is invalid. */
function parseOrText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const PURCHASE = { amount: 250, concept: 'Tacos', categoryName: 'comida' };

describe('create_transaction', () => {
  it('is announced as a tool that writes', async () => {
    const { client } = await call(setUp().financeApi, PURCHASE);
    const { tools } = await client.listTools();
    expect(
      tools.find((tool) => tool.name === 'create_transaction')?.annotations,
    ).toMatchObject({ readOnlyHint: false, destructiveHint: false });
    expect(
      tools.find((tool) => tool.name === 'get_balance')?.annotations,
    ).toMatchObject({ readOnlyHint: true });
  });

  it('without confirming it saves nothing and shows the summary', async () => {
    const { financeApi } = setUp();
    const { body } = await call(financeApi, PURCHASE);

    expect(financeApi.createTransaction).not.toHaveBeenCalled();
    expect(financeApi.listCategories).toHaveBeenCalledWith(
      'user-token',
      'expense',
    );
    expect(body).toEqual({
      status: 'needs_confirmation',
      saved: false,
      preview: {
        type: 'expense',
        amount: 250,
        concept: 'Tacos',
        category: 'Comida',
        paymentMethod: 'cash',
        paidWith: 'Efectivo',
        date: '2026-03-10',
        merchant: null,
      },
    });
  });

  it('saves as the user once confirmed, defaulting the date to today', async () => {
    const { financeApi } = setUp();
    const { body } = await call(financeApi, { ...PURCHASE, confirmed: true });

    expect(financeApi.createTransaction).toHaveBeenCalledTimes(1);
    expect(financeApi.createTransaction).toHaveBeenCalledWith('user-token', {
      type: 'expense',
      subtype: 'variable',
      categoryId: 1,
      amount: 250,
      date: '2026-03-10',
      time: null,
      concept: 'Tacos',
      merchant: null,
      notes: null,
      paymentMethod: 'cash',
      cardId: null,
      accountId: 'cash-1',
    });
    expect(body).toEqual({
      status: 'created',
      saved: true,
      transaction: {
        id: 'tx-1',
        type: 'expense',
        amount: 250,
        concept: 'Tacos',
        category: 'Comida',
        paymentMethod: 'cash',
        date: '2026-03-10',
        budgetAlert: 'warning',
      },
    });
  });

  it('even when confirmed, asks instead of guessing a missing category', async () => {
    const { financeApi } = setUp();
    const { body } = await call(financeApi, {
      ...PURCHASE,
      categoryName: 'mascotas',
      confirmed: true,
    });
    expect(financeApi.createTransaction).not.toHaveBeenCalled();
    expect(body).toMatchObject({
      status: 'needs_input',
      missing: 'category',
      options: ['Comida'],
    });
  });

  it('passes on the backend reason when it refuses, such as not enough funds', async () => {
    const { financeApi } = setUp({
      createTransaction: jest.fn().mockRejectedValue(
        new BackendRequestError(409, '/transactions', {
          error: {
            code: 'insufficient_funds',
            message: 'No hay saldo suficiente en Efectivo.',
            fields: null,
          },
        }),
      ),
    });
    const { result, body } = await call(financeApi, {
      ...PURCHASE,
      confirmed: true,
    });
    expect(result.isError).toBeFalsy();
    expect(body).toEqual({
      status: 'rejected',
      saved: false,
      code: 'insufficient_funds',
      message: 'No hay saldo suficiente en Efectivo.',
      fields: null,
    });
  });

  it('treats a backend outage as a tool error, not as a rejection', async () => {
    const { financeApi } = setUp({
      createTransaction: jest
        .fn()
        .mockRejectedValue(new BackendRequestError(503, '/transactions')),
    });
    const { result, body } = await call(financeApi, {
      ...PURCHASE,
      confirmed: true,
    });
    expect(result.isError).toBe(true);
    expect(body).toEqual({ error: 'backend_request_failed', status: 503 });
  });

  it('rejects a zero or negative amount before reaching the backend', async () => {
    const { financeApi } = setUp();
    const { result } = await call(financeApi, { ...PURCHASE, amount: -5 });
    expect(result.isError).toBe(true);
    expect(financeApi.listCategories).not.toHaveBeenCalled();
  });
});
