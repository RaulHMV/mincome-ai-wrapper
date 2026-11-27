/**
 * Contract with mincome-backend. Every route the assistant depends on lives
 * here, so a route change in the backend is a one-line change in this service.
 */
export const BACKEND_ROUTES = {
  aiQuota: '/users/me/ai-quota',
  aiQuotaUsage: '/users/me/ai-quota/usage',

  conversations: '/conversations',
  conversationMessages: (conversationId: string) =>
    `/conversations/${encodeURIComponent(conversationId)}/messages`,

  dashboardSummary: '/dashboard/summary',
  transactions: '/transactions',
  budgetsStatus: '/budgets/status',
  cards: '/cards',
  cardRecommendation: '/cards/recommendation',
  pockets: '/pockets',
  balanceProjection: '/simulations/projection',
} as const;
