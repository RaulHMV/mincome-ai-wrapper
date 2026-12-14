import type { ChatLanguage } from '../../chat/dto/chat-request.dto';

/** User-facing fallback texts by language. */
export const ASSISTANT_MESSAGES: Record<
  ChatLanguage,
  { readonly NO_ACTION_AVAILABLE: string }
> = {
  es: {
    NO_ACTION_AVAILABLE:
      'Solo puedo ayudarte con consultas sobre tus finanzas en Mincome: saldo, movimientos, presupuestos, apartados, tarjetas y proyecciones. ¿Qué te gustaría consultar?',
  },
  en: {
    NO_ACTION_AVAILABLE:
      'I can only help you with questions about your finances in Mincome: balance, transactions, budgets, pockets, cards, and projections. What would you like to check?',
  },
} as const;
