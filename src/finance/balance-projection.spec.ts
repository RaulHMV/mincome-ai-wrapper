import { ToolInputError } from '../common/errors/tool-input.error';
import { occurrencesBetween, projectBalance } from './balance-projection';
import type { BalanceSummary, RecurringTransactionDto } from './finance.types';

const today = '2026-03-10';
const summary: BalanceSummary = {
  date: today,
  freeBalance: 10000,
  creditUsed: 2000,
  pocketsBalance: 500,
  netWorth: 8500,
};

function recurring(
  overrides: Partial<RecurringTransactionDto>,
): RecurringTransactionDto {
  return {
    id: 'r',
    type: 'expense',
    subtype: 'recurring',
    amount: 100,
    concept: 'Concepto',
    paymentMethod: 'transfer',
    category: { id: 1, name: 'Otros', icon: null },
    account: { id: 'debit', name: 'Nómina', type: 'debit' },
    card: null,
    frequency: 'monthly',
    dayOfMonth: 1,
    startDate: '2026-01-01',
    endDate: null,
    nextRunDate: '2026-04-01',
    isActive: true,
    createdAt: '2026-01-01T00:00:00-06:00',
    ...overrides,
  };
}

const items: RecurringTransactionDto[] = [
  // 03-15, 03-31, 04-15, 04-30
  recurring({
    type: 'income',
    amount: 15000,
    frequency: 'semimonthly',
    dayOfMonth: null,
    startDate: '2026-01-15',
    nextRunDate: '2026-03-15',
  }),
  // 04-01
  recurring({ amount: 8000 }),
  // On credit, day 31 clamped: 03-31, 04-30
  recurring({
    amount: 199.99,
    dayOfMonth: 31,
    startDate: '2026-01-31',
    nextRunDate: '2026-03-31',
    account: { id: 'credit', name: 'Oro', type: 'credit' },
  }),
  // Due on 03-09 (today or before is not projected): 03-16 … 04-13
  recurring({
    amount: 500,
    frequency: 'weekly',
    dayOfMonth: null,
    startDate: '2026-03-02',
    endDate: '2026-04-15',
    nextRunDate: '2026-03-09',
  }),
  recurring({ amount: 99999, isActive: false }),
  recurring({ amount: 99999, nextRunDate: null }),
];

describe('projectBalance', () => {
  it('applies recurring and hypothetical items up to the target date', () => {
    const projection = projectBalance({
      summary,
      recurring: items,
      today,
      targetDate: '2026-04-30',
      hypotheticalItems: [
        { type: 'saving', amount: 1000, date: '2026-03-12' },
        { type: 'expense', amount: 12000, date: '2026-03-13' },
      ],
    });

    expect(projection.projected).toEqual({
      freeBalance: 46500,
      creditUsed: 2399.98,
      pocketsBalance: 1500,
      netWorth: 45600.02,
    });
    expect(projection.totals).toEqual({
      recurringIncome: 60000,
      recurringExpenses: 10899.98,
      hypotheticalIncome: 0,
      hypotheticalExpenses: 12000,
      hypotheticalSavings: 1000,
    });
    expect(projection.recurringOccurrences).toBe(12);
    expect(projection.lowestFreeBalance).toEqual({
      date: '2026-03-13',
      amount: -3000,
    });
    expect(projection.base.netWorth).toBe(8500);
    expect(projection.isEstimate).toBe(true);
  });

  it('defaults hypothetical items to tomorrow', () => {
    const projection = projectBalance({
      summary,
      recurring: [],
      today,
      targetDate: '2026-03-20',
      hypotheticalItems: [{ type: 'income', amount: 0.1 }],
    });

    expect(projection.projected.freeBalance).toBe(10000.1);
  });

  it.each([
    ['2026-03-10', []],
    ['2036-12-31', []],
    [
      '2026-04-30',
      [{ type: 'income' as const, amount: 1, date: '2026-05-01' }],
    ],
  ])('rejects target %s with items %j', (targetDate, hypotheticalItems) => {
    expect(() =>
      projectBalance({
        summary,
        recurring: [],
        today,
        targetDate,
        hypotheticalItems,
      }),
    ).toThrow(ToolInputError);
  });
});

describe('occurrencesBetween', () => {
  it('moves a Feb 29 anniversary to Feb 28 in common years', () => {
    expect(
      occurrencesBetween(
        {
          frequency: 'yearly',
          startDate: '2024-02-29',
          dayOfMonth: null,
          endDate: null,
        },
        '2025-01-01',
        '2026-12-31',
      ),
    ).toEqual(['2025-02-28', '2026-02-28']);
  });
});
