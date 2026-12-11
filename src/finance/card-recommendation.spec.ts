import { recommendCard } from './card-recommendation';
import type { CardDto } from './finance.types';

function card(overrides: Partial<CardDto>): CardDto {
  return {
    id: 'card',
    alias: 'Tarjeta',
    bank: null,
    last4: '1234',
    type: 'credit',
    colorHex: null,
    isActive: true,
    accountId: 'account',
    createdAt: '2026-01-01T00:00:00-06:00',
    creditLimit: 30000,
    cutoffDay: 1,
    dueDay: 20,
    usedCredit: 0,
    availableCredit: 30000,
    nextCutoffDate: '2026-04-01',
    nextDueDate: '2026-04-20',
    paymentToAvoidInterest: 0,
    balance: null,
    ...overrides,
  };
}

const today = '2026-03-10';
const cards = [
  card({ id: 'a', nextDueDate: '2026-04-05', availableCredit: 5000 }),
  card({ id: 'b', nextDueDate: '2026-03-25', availableCredit: 20000 }),
  card({
    id: 'debit',
    type: 'debit',
    nextDueDate: null,
    availableCredit: null,
  }),
  card({ id: 'inactive', isActive: false, nextDueDate: '2026-04-30' }),
  card({ id: 'e', nextDueDate: '2026-04-05', availableCredit: 8000 }),
];

describe('recommendCard', () => {
  it('prefers the latest due date, then the most available credit', () => {
    const result = recommendCard(cards, { today });

    expect(result.reason).toBe('longest_time_to_pay');
    expect(result.recommendation).toMatchObject({
      id: 'e',
      daysUntilDue: 26,
      availableCredit: 8000,
    });
    expect(result.alternatives.map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('only keeps cards with enough available credit for the amount', () => {
    const result = recommendCard(cards, { amount: 6000, today });

    expect(result.recommendation?.id).toBe('e');
    expect(result.alternatives.map(({ id }) => id)).toEqual(['b']);
    expect(result.amount).toBe(6000);
  });

  it('explains when no card can cover the amount', () => {
    expect(recommendCard(cards, { amount: 50000, today })).toEqual({
      recommendation: null,
      reason: 'insufficient_available_credit',
      amount: 50000,
      alternatives: [],
    });
  });

  it('explains when there are no active credit cards', () => {
    expect(recommendCard([cards[2], cards[3]], { today }).reason).toBe(
      'no_active_credit_cards',
    );
  });
});
