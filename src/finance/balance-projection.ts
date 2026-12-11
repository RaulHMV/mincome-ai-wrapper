import { ToolInputError } from '../common/errors/tool-input.error';
import {
  addDays,
  addMonths,
  dayOfMonthIn,
  diffInDays,
  lastDayOfMonth,
  maxDate,
  minDate,
  monthOf,
} from '../common/utils/date.utils';
import type {
  BalanceSummary,
  Frequency,
  RecurringTransactionDto,
} from './finance.types';

/** About ten years: keeps the occurrence loop bounded. */
export const MAX_PROJECTION_DAYS = 3660;

export type HypotheticalItemType = 'income' | 'expense' | 'saving';

export interface HypotheticalItem {
  type: HypotheticalItemType;
  amount: number;
  /** Defaults to tomorrow (the first projected day). */
  date?: string;
  description?: string;
}

export interface ProjectionInput {
  /** Balances as of `today`. */
  summary: BalanceSummary;
  recurring: readonly RecurringTransactionDto[];
  today: string;
  targetDate: string;
  hypotheticalItems?: readonly HypotheticalItem[];
}

export interface Balances {
  freeBalance: number;
  creditUsed: number;
  pocketsBalance: number;
  netWorth: number;
}

export interface BalanceProjection {
  today: string;
  targetDate: string;
  base: Balances;
  projected: Balances;
  totals: {
    recurringIncome: number;
    recurringExpenses: number;
    hypotheticalIncome: number;
    hypotheticalExpenses: number;
    hypotheticalSavings: number;
  };
  recurringOccurrences: number;
  /** The lowest free balance reached on any day of the horizon (today included). */
  lowestFreeBalance: { date: string; amount: number };
  /** Variable spending is not included, so this is an estimate. */
  isEstimate: true;
}

interface Movement {
  date: string;
  freeCents: number;
  creditCents: number;
  pocketsCents: number;
}

interface CentsTotals {
  recurringIncome: number;
  recurringExpenses: number;
  hypotheticalIncome: number;
  hypotheticalExpenses: number;
  hypotheticalSavings: number;
}

/**
 * Projects balances to `targetDate` by applying, after today, every pending
 * occurrence of the active recurring items plus the hypothetical items. Works
 * in cents to avoid floating point drift; real data is never modified.
 */
export function projectBalance({
  summary,
  recurring,
  today,
  targetDate,
  hypotheticalItems = [],
}: ProjectionInput): BalanceProjection {
  const horizon = diffInDays(today, targetDate);
  if (horizon < 1) {
    throw new ToolInputError('targetDate must be after today.');
  }
  if (horizon > MAX_PROJECTION_DAYS) {
    throw new ToolInputError(
      `targetDate must be at most ${MAX_PROJECTION_DAYS} days ahead.`,
    );
  }

  const firstDay = addDays(today, 1);
  const totals: CentsTotals = {
    recurringIncome: 0,
    recurringExpenses: 0,
    hypotheticalIncome: 0,
    hypotheticalExpenses: 0,
    hypotheticalSavings: 0,
  };
  const movements: Movement[] = [];
  let recurringOccurrences = 0;

  for (const item of recurring) {
    if (!item.isActive || item.nextRunDate === null) {
      continue;
    }
    const cents = toCents(item.amount);
    const onCredit = item.account.type === 'credit';
    const sign = item.type === 'income' ? 1 : -1;

    for (const date of occurrencesBetween(
      item,
      maxDate(item.nextRunDate, firstDay),
      targetDate,
    )) {
      recurringOccurrences += 1;
      if (item.type === 'income') {
        totals.recurringIncome += cents;
      } else {
        totals.recurringExpenses += cents;
      }
      movements.push(
        onCredit
          ? // Spending on credit raises the debt; income on it pays it down.
            { date, freeCents: 0, creditCents: -sign * cents, pocketsCents: 0 }
          : { date, freeCents: sign * cents, creditCents: 0, pocketsCents: 0 },
      );
    }
  }

  for (const item of hypotheticalItems) {
    const date = item.date ?? firstDay;
    if (date < firstDay || date > targetDate) {
      throw new ToolInputError(
        `Hypothetical item dates must be between ${firstDay} and ${targetDate}.`,
      );
    }
    const cents = toCents(item.amount);
    switch (item.type) {
      case 'income':
        totals.hypotheticalIncome += cents;
        movements.push({
          date,
          freeCents: cents,
          creditCents: 0,
          pocketsCents: 0,
        });
        break;
      case 'expense':
        totals.hypotheticalExpenses += cents;
        movements.push({
          date,
          freeCents: -cents,
          creditCents: 0,
          pocketsCents: 0,
        });
        break;
      case 'saving':
        totals.hypotheticalSavings += cents;
        movements.push({
          date,
          freeCents: -cents,
          creditCents: 0,
          pocketsCents: cents,
        });
        break;
    }
  }

  movements.sort((a, b) => a.date.localeCompare(b.date));

  let free = toCents(summary.freeBalance);
  let credit = toCents(summary.creditUsed);
  let pockets = toCents(summary.pocketsBalance);
  const lowest = { date: today, cents: free };

  for (let index = 0; index < movements.length; index += 1) {
    const movement = movements[index];
    free += movement.freeCents;
    credit += movement.creditCents;
    pockets += movement.pocketsCents;

    const isLastOfDay = movements[index + 1]?.date !== movement.date;
    if (isLastOfDay && free < lowest.cents) {
      lowest.date = movement.date;
      lowest.cents = free;
    }
  }

  return {
    today,
    targetDate,
    base: {
      freeBalance: summary.freeBalance,
      creditUsed: summary.creditUsed,
      pocketsBalance: summary.pocketsBalance,
      netWorth: summary.netWorth,
    },
    projected: {
      freeBalance: fromCents(free),
      creditUsed: fromCents(credit),
      pocketsBalance: fromCents(pockets),
      netWorth: fromCents(free + pockets - credit),
    },
    totals: {
      recurringIncome: fromCents(totals.recurringIncome),
      recurringExpenses: fromCents(totals.recurringExpenses),
      hypotheticalIncome: fromCents(totals.hypotheticalIncome),
      hypotheticalExpenses: fromCents(totals.hypotheticalExpenses),
      hypotheticalSavings: fromCents(totals.hypotheticalSavings),
    },
    recurringOccurrences,
    lowestFreeBalance: { date: lowest.date, amount: fromCents(lowest.cents) },
    isEstimate: true,
  };
}

interface RecurrenceRule {
  frequency: Frequency;
  startDate: string;
  dayOfMonth: number | null;
  endDate: string | null;
}

/** Occurrences in [from, to], with the same rules as mincome-backend's recurrence.ts. */
export function occurrencesBetween(
  rule: RecurrenceRule,
  from: string,
  to: string,
): string[] {
  const last = rule.endDate === null ? to : minDate(to, rule.endDate);
  const occurrences: string[] = [];
  let current = firstOccurrenceOnOrAfter(rule, from);

  while (current <= last) {
    occurrences.push(current);
    current = firstOccurrenceOnOrAfter(rule, addDays(current, 1));
  }
  return occurrences;
}

function firstOccurrenceOnOrAfter(rule: RecurrenceRule, date: string): string {
  const from = maxDate(date, rule.startDate);

  switch (rule.frequency) {
    case 'weekly': {
      const weeks = Math.ceil(diffInDays(rule.startDate, from) / 7);
      return addDays(rule.startDate, weeks * 7);
    }
    case 'semimonthly': {
      const month = monthOf(from);
      const middle = `${month}-15`;
      return from <= middle ? middle : lastDayOfMonth(month);
    }
    case 'monthly': {
      const day = rule.dayOfMonth ?? Number(rule.startDate.slice(8, 10));
      const inMonth = dayOfMonthIn(monthOf(from), day);
      return inMonth >= from
        ? inMonth
        : dayOfMonthIn(addMonths(monthOf(from), 1), day);
    }
    case 'yearly': {
      const year = Number(from.slice(0, 4));
      const thisYear = anniversaryIn(year, rule.startDate);
      return thisYear >= from
        ? thisYear
        : anniversaryIn(year + 1, rule.startDate);
    }
  }
}

/** The anniversary of `startDate` in `year` (Feb 29 becomes Feb 28). */
function anniversaryIn(year: number, startDate: string): string {
  const month = `${String(year).padStart(4, '0')}-${startDate.slice(5, 7)}`;
  return dayOfMonthIn(month, Number(startDate.slice(8, 10)));
}

function toCents(amount: number): number {
  return Math.round(amount * 100);
}

function fromCents(cents: number): number {
  // Normalizes -0 so the JSON never shows it.
  return cents === 0 ? 0 : cents / 100;
}
