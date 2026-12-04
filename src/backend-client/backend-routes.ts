/**
 * Contract with mincome-backend's public API (`BACKEND_API_URL` + `/api/v1`).
 * The tools only read, always with the end user's JWT, never the database (RNF2).
 */
export const BACKEND_API_PREFIX = '/api/v1';

export const BACKEND_ROUTES = {
  balancesSummary: '/balances/summary',
  transactions: '/transactions',
  budgets: '/budgets',
  cards: '/cards',
  pockets: '/pockets',
  recurringTransactions: '/recurring-transactions',
} as const;
