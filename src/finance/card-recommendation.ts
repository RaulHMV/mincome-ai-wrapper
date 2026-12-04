import { diffInDays } from '../common/utils/date.utils';
import type { CardDto } from './finance.types';

export type CardRecommendationReason =
  | 'longest_time_to_pay'
  | 'no_active_credit_cards'
  | 'insufficient_available_credit';

export interface RecommendedCard {
  id: string;
  alias: string;
  bank: string | null;
  last4: string | null;
  availableCredit: number;
  nextCutoffDate: string | null;
  nextDueDate: string;
  daysUntilDue: number;
}

export interface CardRecommendation {
  recommendation: RecommendedCard | null;
  reason: CardRecommendationReason;
  amount: number | null;
  /** Other eligible cards, best first. */
  alternatives: RecommendedCard[];
}

export interface CardRecommendationOptions {
  /** Purchase amount; when given, the card must have at least this much available credit. */
  amount?: number;
  today: string;
}

type CreditCard = CardDto & { nextDueDate: string };

/**
 * Picks the active credit card that gives the longest time until the payment
 * is due: buying right after the cutoff pushes the due date furthest away.
 * Ties go to the card with more available credit.
 */
export function recommendCard(
  cards: readonly CardDto[],
  { amount, today }: CardRecommendationOptions,
): CardRecommendation {
  const creditCards = cards.filter(
    (card): card is CreditCard =>
      card.isActive && card.type === 'credit' && card.nextDueDate !== null,
  );

  if (creditCards.length === 0) {
    return emptyResult('no_active_credit_cards', amount);
  }

  const eligible = creditCards
    .filter((card) => amount === undefined || availableOf(card) >= amount)
    .sort(
      (a, b) =>
        b.nextDueDate.localeCompare(a.nextDueDate) ||
        availableOf(b) - availableOf(a),
    )
    .map((card) => toRecommended(card, today));

  if (eligible.length === 0) {
    return emptyResult('insufficient_available_credit', amount);
  }

  const [best, ...alternatives] = eligible;
  return {
    recommendation: best,
    reason: 'longest_time_to_pay',
    amount: amount ?? null,
    alternatives,
  };
}

function availableOf(card: CardDto): number {
  return card.availableCredit ?? 0;
}

function toRecommended(card: CreditCard, today: string): RecommendedCard {
  return {
    id: card.id,
    alias: card.alias,
    bank: card.bank,
    last4: card.last4,
    availableCredit: availableOf(card),
    nextCutoffDate: card.nextCutoffDate,
    nextDueDate: card.nextDueDate,
    daysUntilDue: diffInDays(today, card.nextDueDate),
  };
}

function emptyResult(
  reason: CardRecommendationReason,
  amount: number | undefined,
): CardRecommendation {
  return {
    recommendation: null,
    reason,
    amount: amount ?? null,
    alternatives: [],
  };
}
