import type { AiQuota } from './quota.types';
import { evaluateQuota } from './quota.utils';

const premiumQuota: AiQuota = {
  planName: 'premium',
  includesAssistant: true,
  period: '2026-11-01',
  queriesUsed: 10,
  queriesLimit: 100,
  tokensUsed: 5_000,
  tokensLimit: 200_000,
};

describe('evaluateQuota', () => {
  it('allows usage while both limits have room', () => {
    expect(evaluateQuota(premiumQuota)).toEqual({
      isAllowed: true,
      remainingQueries: 90,
      remainingTokens: 195_000,
    });
  });

  it('denies plans without the assistant', () => {
    expect(
      evaluateQuota({ ...premiumQuota, includesAssistant: false }),
    ).toMatchObject({
      isAllowed: false,
      denialReason: 'ASSISTANT_NOT_INCLUDED',
    });
  });

  it('denies when queries are exhausted, never reporting negative remainders', () => {
    expect(evaluateQuota({ ...premiumQuota, queriesUsed: 120 })).toMatchObject({
      isAllowed: false,
      denialReason: 'QUERIES_EXHAUSTED',
      remainingQueries: 0,
    });
  });

  it('denies when tokens are exhausted', () => {
    expect(
      evaluateQuota({ ...premiumQuota, tokensUsed: 200_000 }),
    ).toMatchObject({ isAllowed: false, denialReason: 'TOKENS_EXHAUSTED' });
  });
});
