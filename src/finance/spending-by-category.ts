import type { CategorySummary, MovementDto } from './finance.types';

export interface CategorySpending {
  category: CategorySummary | null;
  amount: number;
  /** Share of the period's spending, 0 to 100. */
  percentage: number;
  movements: number;
}

/**
 * Groups expenses by category, the largest first. The backend has no endpoint
 * for it; works in cents to avoid floating point drift.
 */
export function groupSpendingByCategory(
  expenses: readonly MovementDto[],
): CategorySpending[] {
  const groups = new Map<
    number | null,
    { category: CategorySummary | null; cents: number; movements: number }
  >();
  let totalCents = 0;

  for (const { category, amount } of expenses) {
    const cents = Math.round(amount * 100);
    const key = category?.id ?? null;
    const group = groups.get(key) ?? { category, cents: 0, movements: 0 };
    group.cents += cents;
    group.movements += 1;
    groups.set(key, group);
    totalCents += cents;
  }

  return [...groups.values()]
    .sort((a, b) => b.cents - a.cents)
    .map(({ category, cents, movements }) => ({
      category,
      amount: cents / 100,
      percentage: Math.round((cents / totalCents) * 100),
      movements,
    }));
}
