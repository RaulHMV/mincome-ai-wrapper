/**
 * Contract with mincome-backend's public API (`BACKEND_API_URL` + `/api/v1`).
 * The tools only read, always with the end user's JWT, never the database (RNF2).
 */
export const BACKEND_API_PREFIX = '/api/v1';

export const BACKEND_ROUTES = {
  accounts: '/accounts',
  alerts: '/alerts',
  balanceProjections: '/balance-projections',
  balancesSummary: '/balances/summary',
  budgets: '/budgets',
  calendar: '/calendar',
  cards: '/cards',
  categories: '/categories',
  dashboard: '/dashboard',
  movements: '/movements',
  pockets: '/pockets',
} as const;
