import type { AiQuota, QuotaEvaluation } from './quota.types';

export function evaluateQuota(quota: AiQuota): QuotaEvaluation {
  const remainingQueries = Math.max(quota.queriesLimit - quota.queriesUsed, 0);
  const remainingTokens = Math.max(quota.tokensLimit - quota.tokensUsed, 0);
  const remaining = { remainingQueries, remainingTokens };

  if (!quota.includesAssistant) {
    return {
      isAllowed: false,
      denialReason: 'ASSISTANT_NOT_INCLUDED',
      ...remaining,
    };
  }

  if (remainingQueries === 0) {
    return {
      isAllowed: false,
      denialReason: 'QUERIES_EXHAUSTED',
      ...remaining,
    };
  }

  if (remainingTokens === 0) {
    return { isAllowed: false, denialReason: 'TOKENS_EXHAUSTED', ...remaining };
  }

  return { isAllowed: true, ...remaining };
}
