export interface AiQuota {
  planName: string;
  includesAssistant: boolean;
  /** First day of the month, ISO date (`cuotas_ia.periodo`). */
  period: string;
  queriesUsed: number;
  queriesLimit: number;
  tokensUsed: number;
  tokensLimit: number;
}

export type QuotaDenialReason =
  'ASSISTANT_NOT_INCLUDED' | 'QUERIES_EXHAUSTED' | 'TOKENS_EXHAUSTED';

export interface QuotaEvaluation {
  isAllowed: boolean;
  denialReason?: QuotaDenialReason;
  remainingQueries: number;
  remainingTokens: number;
}

export interface AiUsageRecord {
  queries: number;
  inputTokens: number;
  outputTokens: number;
}
