import { ToolInputError } from '../../common/errors/tool-input.error';
import type { FinanceApi } from '../../finance/finance.api';
import type { MovementDto } from '../../finance/finance.types';
import { getBalanceTool } from './get-balance.tool';
import { getMonthSummaryTool } from './get-month-summary.tool';
import { getSpendingByCategoryTool } from './get-spending-by-category.tool';
import { listBudgetStatusTool } from './list-budget-status.tool';
import { listPocketsTool } from './list-pockets.tool';
import { searchMovementsTool } from './search-movements.tool';
import type { ToolContext } from './tool.types';

function contextWith(financeApi: Partial<FinanceApi>): ToolContext {
  return {
    financeApi: financeApi as FinanceApi,
    accessToken: 'user-token',
    today: '2026-03-10',
  };
}

function expense(overrides: Partial<MovementDto> = {}): MovementDto {
  return {
    id: 'movement',
    kind: 'expense',
    title: 'Uber',
    amount: 85,
    date: '2026-03-09',
    time: null,
    category: { id: 4, name: 'Transporte', icon: 'car' },
    icon: 'car',
    account: { id: 'account', name: 'Nómina', type: 'debit' },
    card: null,
    pocket: null,
    destinationAccount: null,
    ...overrides,
  };
}

const food = { id: 1, name: 'Comida', icon: 'utensils-crossed' };

describe('get_spending_by_category', () => {
  it('defaults to the current month and groups every expense', async () => {
    const searchMovements = jest.fn().mockResolvedValue({
      items: [
        expense({ amount: 0.1 }),
        expense({ amount: 0.2 }),
        expense({ amount: 0.7, category: food }),
      ],
      total: 3,
      summary: { expense: 1 },
    });

    const result = await getSpendingByCategoryTool.execute(
      contextWith({ searchMovements }),
      {},
    );

    expect(searchMovements).toHaveBeenCalledTimes(1);
    expect(searchMovements).toHaveBeenCalledWith('user-token', {
      kind: ['expense'],
      from: '2026-03-01',
      to: '2026-03-10',
      page: 1,
      pageSize: 100,
    });
    expect(result.data).toEqual({
      from: '2026-03-01',
      to: '2026-03-10',
      totalExpense: 1,
      categories: [
        { category: 'Comida', amount: 0.7, percentage: 70, movements: 1 },
        { category: 'Transporte', amount: 0.3, percentage: 30, movements: 2 },
      ],
    });
    expect(result.block).toMatchObject({
      type: 'spendingByCategory',
      data: {
        total: 1,
        categories: [{ category: food, amount: 0.7 }, { amount: 0.3 }],
      },
    });
  });

  it('reads every page of the period', async () => {
    const searchMovements = jest
      .fn()
      .mockImplementation((_token, { page }: { page: number }) =>
        Promise.resolve({
          items: Array.from({ length: page === 3 ? 50 : 100 }, () =>
            expense({ amount: 1 }),
          ),
          total: 250,
          summary: { expense: 250 },
        }),
      );

    const result = await getSpendingByCategoryTool.execute(
      contextWith({ searchMovements }),
      { from: '2026-01-01' },
    );

    expect(searchMovements).toHaveBeenCalledTimes(3);
    expect(result.data).toMatchObject({
      totalExpense: 250,
      categories: [{ category: 'Transporte', amount: 250, movements: 250 }],
    });
  });

  it('asks for a shorter period instead of answering with part of it', async () => {
    const searchMovements = jest
      .fn()
      .mockResolvedValue({ items: [], total: 501, summary: { expense: 1 } });

    await expect(
      getSpendingByCategoryTool.execute(contextWith({ searchMovements }), {}),
    ).rejects.toThrow(ToolInputError);
  });

  it('answers an empty period', async () => {
    const searchMovements = jest
      .fn()
      .mockResolvedValue({ items: [], total: 0, summary: { expense: 0 } });

    expect(
      await getSpendingByCategoryTool.execute(
        contextWith({ searchMovements }),
        {},
      ),
    ).toEqual({
      data: {
        from: '2026-03-01',
        to: '2026-03-10',
        totalExpense: 0,
        categories: [],
      },
      block: undefined,
    });
  });
});

describe('search_movements', () => {
  it("gives the model the backend's totals and only the fields it needs", async () => {
    const summary = {
      income: 0,
      expense: 5085,
      pocketDeposits: 0,
      pocketWithdrawals: 0,
      balance: -5085,
    };
    const searchMovements = jest.fn().mockResolvedValue({
      items: [expense()],
      page: 1,
      pageSize: 10,
      total: 42,
      summary,
    });

    const { data, block } = await searchMovementsTool.execute(
      contextWith({ searchMovements }),
      { page: 1, categoryId: 4 },
    );

    expect(data).toEqual({
      summary,
      movementsFound: 42,
      page: 1,
      items: [
        {
          date: '2026-03-09',
          kind: 'expense',
          title: 'Uber',
          amount: 85,
          account: 'Nómina',
          category: 'Transporte',
        },
      ],
    });
    // The user sees the whole movement, as the backend sent it.
    expect(block).toEqual({
      type: 'movements',
      data: { items: [expense()], summary, total: 42 },
    });
  });

  it('shows no table when there is nothing to show', async () => {
    const searchMovements = jest
      .fn()
      .mockResolvedValue({ items: [], page: 1, total: 0, summary: {} });

    const { block } = await searchMovementsTool.execute(
      contextWith({ searchMovements }),
      { page: 1 },
    );

    expect(block).toBeUndefined();
  });
});

describe('get_balance', () => {
  it("leaves out the accounts for a past date: their balance is today's", async () => {
    const getBalanceSummary = jest.fn().mockResolvedValue({ netWorth: 42 });
    const listAccounts = jest.fn();

    const result = await getBalanceTool.execute(
      contextWith({ getBalanceSummary, listAccounts }),
      { date: '2026-01-31' },
    );

    expect(result).toEqual({ data: { summary: { netWorth: 42 } } });
    expect(listAccounts).not.toHaveBeenCalled();
  });
});

describe('amounts worked out for the model', () => {
  it('get_month_summary gives what is left of the month', async () => {
    const getDashboard = jest.fn().mockResolvedValue({
      month: '2026-03',
      summary: { monthIncome: 10000.1, monthExpense: 4820.2 },
      credit: { used: 0, limit: 0 },
    });

    expect(
      await getMonthSummaryTool.execute(contextWith({ getDashboard }), {}),
    ).toMatchObject({ data: { summary: { monthBalance: 5179.9 } } });
  });

  it('list_budget_status gives what is left, negative when exceeded', async () => {
    const listBudgets = jest
      .fn()
      .mockResolvedValue([
        { category: food, limit: 800, spent: 820.5, percentage: 102 },
      ]);

    expect(
      await listBudgetStatusTool.execute(contextWith({ listBudgets }), {}),
    ).toMatchObject({ data: [{ category: 'Comida', remaining: -20.5 }] });
  });

  it('list_pockets gives what is missing and leaves out closed pockets', async () => {
    const pocket = { name: 'Viaje', balance: 400, isActive: true };
    const listPockets = jest.fn().mockResolvedValue([
      { ...pocket, targetAmount: 1000 },
      { ...pocket, targetAmount: 300 },
      { ...pocket, targetAmount: null },
      { ...pocket, targetAmount: 1000, isActive: false },
    ]);

    const result = await listPocketsTool.execute(
      contextWith({ listPockets }),
      {},
    );

    expect(
      (result.data as { remaining: number | null }[]).map(
        ({ remaining }) => remaining,
      ),
    ).toEqual([600, 0, null]);
  });
});
