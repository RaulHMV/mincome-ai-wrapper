/**
 * Response shapes of mincome-backend's public API (its `*.mapper.ts` DTOs).
 * Money is a number with two decimals; dates are `YYYY-MM-DD`.
 */

export type CardType = 'credit' | 'debit';
export type AccountType = 'cash' | 'debit' | 'credit';
export type AlertLevel = 'none' | 'warning' | 'exceeded';
export type CategoryAppliesTo = 'income' | 'expense' | 'both';

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface CategorySummary {
  id: number;
  name: string;
  icon: string | null;
}

export interface AccountSummary {
  id: string;
  name: string;
  type: AccountType;
}

export interface CardSummary {
  id: string;
  alias: string;
  last4: string | null;
  type: CardType;
}

export interface PocketSummary {
  id: string;
  name: string;
  icon: string | null;
}

/** `GET /categories`. */
export interface CategoryDto extends CategorySummary {
  appliesTo: CategoryAppliesTo;
  isSystem: boolean;
  isActive: boolean;
}

/** `GET /accounts`. */
export interface AccountDto extends AccountSummary {
  /** Negative on credit accounts: it is debt. */
  balance: number;
  initialBalance: number;
  initialBalanceDate: string;
  isActive: boolean;
  cards: CardSummary[];
}

/** `GET /balances/summary`. */
export interface BalanceSummary {
  date: string;
  /** Cash and debit accounts. */
  freeBalance: number;
  /** Credit card debt, positive when the user owes money. */
  creditUsed: number;
  pocketsBalance: number;
  /** freeBalance + pocketsBalance − creditUsed. */
  netWorth: number;
}

export const MOVEMENT_KINDS = [
  'income',
  'expense',
  'pocketDeposit',
  'pocketWithdrawal',
  'transfer',
] as const;

export type MovementKind = (typeof MOVEMENT_KINDS)[number];

/** `GET /movements` items: transactions, pocket movements and transfers. */
export interface MovementDto {
  id: string;
  kind: MovementKind;
  title: string;
  amount: number;
  date: string;
  time: string | null;
  category: CategorySummary | null;
  icon: string | null;
  /** On transfers, the source account. */
  account: AccountSummary;
  card: CardSummary | null;
  pocket: PocketSummary | null;
  destinationAccount: AccountSummary | null;
}

/** Totals of everything that matches the filters, not only of the page. */
export interface MovementSummary {
  income: number;
  expense: number;
  pocketDeposits: number;
  pocketWithdrawals: number;
  /** income − expense. */
  balance: number;
}

/** `GET /movements`. */
export interface MovementPage extends Page<MovementDto> {
  summary: MovementSummary;
}

export interface MovementFilters {
  kind?: MovementKind[];
  from?: string;
  to?: string;
  /** Concept, merchant, notes, category, account or card; ignores accents. */
  q?: string;
  categoryId?: number;
  accountType?: AccountType;
  minAmount?: number;
  maxAmount?: number;
  page?: number;
  pageSize?: number;
}

/** `GET /budgets?month=YYYY-MM`: spent, percentage and alertLevel are for that month. */
export interface BudgetDto {
  id: string;
  category: CategorySummary;
  limit: number;
  alertThreshold: number;
  spent: number;
  percentage: number;
  alertLevel: AlertLevel;
  isActive: boolean;
  effectiveFrom: string;
}

/** `GET /dashboard?month=YYYY-MM`, only the fields the tools use. */
export interface DashboardDto {
  month: string;
  summary: {
    netWorth: number;
    freeBalance: number;
    pocketsBalance: number;
    pocketsInProgress: number;
    monthExpense: number;
    monthIncome: number;
  };
  credit: { used: number; limit: number };
  netWorthHistory: { month: string; netWorth: number }[];
}

/** `GET /alerts`, the most urgent first. */
export type AlertDto = { id: string; isRead: boolean } & (
  | {
      type: 'budget';
      alertLevel: 'warning' | 'exceeded';
      percentage: number;
      budgetId: string;
      category: CategorySummary;
    }
  | {
      type: 'cardPayment';
      dueDate: string;
      daysLeft: number;
      amount: number;
      card: CardSummary;
    }
  | {
      type: 'pocketGoal';
      targetDate: string;
      daysLeft: number;
      progress: number;
      pocket: PocketSummary;
    }
);

/** `GET /cards`. Credit fields are null on debit cards. */
export interface CardDto {
  id: string;
  alias: string;
  bank: string | null;
  last4: string | null;
  type: CardType;
  colorHex: string | null;
  isActive: boolean;
  accountId: string;
  createdAt: string;
  creditLimit: number | null;
  cutoffDay: number | null;
  dueDay: number | null;
  usedCredit: number | null;
  availableCredit: number | null;
  nextCutoffDate: string | null;
  nextDueDate: string | null;
  paymentToAvoidInterest: number | null;
  balance: number | null;
}

/** `GET /pockets`. */
export interface PocketDto {
  id: string;
  name: string;
  balance: number;
  targetAmount: number | null;
  targetDate: string | null;
  progress: number | null;
  icon: string | null;
  colorHex: string | null;
  isActive: boolean;
  createdAt: string;
}

/** `GET /calendar?month=YYYY-MM`. */
export interface CalendarDto {
  month: string;
  events: {
    date: string;
    type: 'payment' | 'income' | 'cutoff';
    title: string;
    /** null on cutoffs and on card payments whose cutoff has not passed yet. */
    amount: number | null;
    source: { type: 'recurringTransaction' | 'card'; id: string };
  }[];
}

export interface BalanceProjectionQuery {
  date: string;
  extraIncome?: number;
  extraExpense?: number;
  dailySaving?: number;
}

/** `GET /balance-projections`: the same numbers as the app's simulator. */
export interface BalanceProjection {
  date: string;
  freeBalance: number;
  incomeUntilDate: number;
  paymentsUntilDate: number;
  extraIncome: number;
  extraExpense: number;
  dailySaving: number;
  savingsUntilDate: number;
  projectedFreeBalance: number;
}
