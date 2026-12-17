/**
 * Response shapes of mincome-backend's public API (its `*.mapper.ts` DTOs).
 * Money is a number with two decimals; dates are `YYYY-MM-DD`.
 */

export type FlowType = 'income' | 'expense';
export type FlowSubtype = 'recurring' | 'variable' | 'fixed';
export type PaymentMethod = 'cash' | 'transfer' | 'card';
export type CardType = 'credit' | 'debit';
export type AccountType = 'cash' | 'debit' | 'credit';
export type Frequency = 'weekly' | 'semimonthly' | 'monthly' | 'yearly';
export type AlertLevel = 'none' | 'warning' | 'exceeded';

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

/** `GET /categories`. */
export interface CategoryDto extends CategorySummary {
  appliesTo: 'income' | 'expense' | 'both';
  isActive: boolean;
}

/** `GET /accounts`: cash, debit accounts and each credit card's account. */
export interface AccountDto extends AccountSummary {
  isActive: boolean;
  cards: CardSummary[];
}

/** Body of `POST /transactions`. */
export interface CreateTransactionBody {
  type: FlowType;
  subtype: FlowSubtype;
  categoryId: number;
  amount: number;
  date: string;
  time: string | null;
  concept: string;
  merchant: string | null;
  notes: string | null;
  paymentMethod: PaymentMethod;
  cardId: string | null;
  accountId: string | null;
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

/** `GET /transactions` items. */
export interface TransactionDto {
  id: string | null;
  date: string;
  time: string | null;
  type: FlowType;
  subtype: FlowSubtype;
  amount: number;
  concept: string;
  merchant: string | null;
  notes: string | null;
  paymentMethod: PaymentMethod;
  category: CategorySummary;
  account: AccountSummary;
  card: CardSummary | null;
  recurringTransactionId: string | null;
  alertLevel: AlertLevel;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionFilters {
  from?: string;
  to?: string;
  type?: FlowType;
  categoryId?: number;
  accountId?: string;
  cardId?: string;
  search?: string;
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

/** `GET /recurring-transactions`. */
export interface RecurringTransactionDto {
  id: string;
  type: FlowType;
  subtype: FlowSubtype;
  amount: number;
  concept: string;
  paymentMethod: PaymentMethod;
  category: CategorySummary;
  account: AccountSummary;
  card: CardSummary | null;
  frequency: Frequency;
  /** Only for monthly. */
  dayOfMonth: number | null;
  startDate: string;
  endDate: string | null;
  /** null when paused or finished. */
  nextRunDate: string | null;
  isActive: boolean;
  createdAt: string;
}
