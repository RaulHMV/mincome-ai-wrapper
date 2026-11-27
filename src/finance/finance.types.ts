/**
 * Shapes returned by mincome-backend. They mirror the data dictionary in
 * mincome-start/README.md, with field names in English (camelCase).
 */

export type FlowType = 'income' | 'expense';
export type FlowSubtype = 'recurring' | 'variable' | 'fixed';
export type PaymentMethod = 'cash' | 'transfer' | 'card';
export type CardType = 'credit' | 'debit';
export type AlertLevel = 'none' | 'warning' | 'exceeded';
export type SimulationItemType = 'income' | 'expense' | 'saving';
export type SummaryPeriod = 'week' | 'month' | 'quarter' | 'year';

export interface BalanceSummary {
  currency: string;
  totalBalance: number;
  freeBalance: number;
  pocketsBalance: number;
  periodIncome: number;
  periodExpenses: number;
  period: SummaryPeriod;
}

export interface Transaction {
  id: string;
  flowType: FlowType;
  subtype: FlowSubtype;
  amount: number;
  date: string;
  concept: string;
  merchantAlias?: string;
  categoryName: string;
  paymentMethod: PaymentMethod;
  cardAlias?: string;
  alertLevel: AlertLevel;
}

export interface TransactionFilters {
  search?: string;
  startDate?: string;
  endDate?: string;
  flowType?: FlowType;
  categoryIds?: number[];
  minAmount?: number;
  maxAmount?: number;
  page?: number;
}

export interface BudgetStatus {
  categoryId: number;
  categoryName: string;
  limitAmount: number;
  spentAmount: number;
  usagePercentage: number;
  alertThreshold: number;
  alertLevel: AlertLevel;
}

export interface Card {
  id: string;
  alias: string;
  cardType: CardType;
  cutoffDay: number;
  paymentDueDay: number;
  daysUntilCutoff: number;
  daysUntilPaymentDue: number;
}

export interface CardRecommendation {
  recommendedCard: Card | null;
  reason: string;
}

export interface Pocket {
  id: string;
  name: string;
  balance: number;
  goalAmount?: number;
  goalDate?: string;
  progressPercentage?: number;
}

export interface HypotheticalItem {
  date: string;
  type: SimulationItemType;
  amount: number;
  description?: string;
}

export interface BalanceProjectionRequest {
  targetDate: string;
  hypotheticalItems: HypotheticalItem[];
}

export interface BalanceProjection {
  baseBalance: number;
  projectedBalance: number;
  targetDate: string;
  timeline: { date: string; balance: number }[];
}
