import type {
  AccountDto,
  CategoryDto,
  CreateTransactionBody,
  FlowType,
  PaymentMethod,
} from './finance.types';

/** What the model understood from the user, with names instead of ids. */
export interface TransactionDraft {
  type: FlowType;
  amount: number;
  concept: string;
  categoryName: string;
  paymentMethod: PaymentMethod;
  accountName?: string;
  cardName?: string;
  date: string;
  merchant?: string;
  notes?: string;
}

export interface TransactionPreview {
  type: FlowType;
  amount: number;
  concept: string;
  category: string;
  paymentMethod: PaymentMethod;
  /** Account name; for card payments, the card's alias. */
  paidWith: string;
  date: string;
  merchant: string | null;
}

export type DraftResolution =
  | {
      status: 'ready';
      body: CreateTransactionBody;
      preview: TransactionPreview;
    }
  | {
      status: 'needs_input';
      missing: 'category' | 'account' | 'card' | 'payment_method';
      message: string;
      /** What the user can pick from. */
      options: string[];
    };

/** "  Cafetería  " and "cafeteria" are the same. */
export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Exact match first; otherwise the only one that contains, or is contained in, the query. */
function pickByName<T>(
  query: string,
  candidates: T[],
  nameOf: (candidate: T) => string,
): { found: T | null; ambiguous: T[] } {
  const wanted = normalizeName(query);
  const exact = candidates.filter((c) => normalizeName(nameOf(c)) === wanted);
  if (exact.length === 1) {
    return { found: exact[0], ambiguous: [] };
  }
  const partial = candidates.filter((candidate) => {
    const name = normalizeName(nameOf(candidate));
    return name.length > 0 && (name.includes(wanted) || wanted.includes(name));
  });
  if (partial.length === 1) {
    return { found: partial[0], ambiguous: [] };
  }
  return { found: null, ambiguous: partial.length > 1 ? partial : [] };
}

interface CardOption {
  id: string;
  accountId: string;
  alias: string;
  last4: string | null;
}

function cardLabel(card: CardOption): string {
  return card.last4 ? `${card.alias} (••${card.last4})` : card.alias;
}

/**
 * Turns a draft into the body of `POST /transactions`, or says what is missing.
 * Mirrors the backend's rules (PaymentSourceResolver): cash goes through a cash
 * account, transfer through a debit account, card through the card's own
 * account, and an income never goes in by card.
 */
export function resolveDraft(
  draft: TransactionDraft,
  categories: CategoryDto[],
  accounts: AccountDto[],
): DraftResolution {
  const category = resolveCategory(draft, categories);
  if ('status' in category) {
    return category;
  }

  const source =
    draft.paymentMethod === 'card'
      ? resolveCard(draft, accounts)
      : resolveAccount(draft, accounts);
  if ('status' in source) {
    return source;
  }

  const body: CreateTransactionBody = {
    type: draft.type,
    subtype: 'variable',
    categoryId: category.id,
    amount: draft.amount,
    date: draft.date,
    time: null,
    concept: draft.concept,
    merchant: draft.merchant ?? null,
    notes: draft.notes ?? null,
    paymentMethod: draft.paymentMethod,
    cardId: source.cardId,
    accountId: source.accountId,
  };
  return {
    status: 'ready',
    body,
    preview: {
      type: draft.type,
      amount: draft.amount,
      concept: draft.concept,
      category: category.name,
      paymentMethod: draft.paymentMethod,
      paidWith: source.label,
      date: draft.date,
      merchant: draft.merchant ?? null,
    },
  };
}

function resolveCategory(
  draft: TransactionDraft,
  categories: CategoryDto[],
): CategoryDto | Extract<DraftResolution, { status: 'needs_input' }> {
  const usable = categories.filter(
    (category) =>
      category.isActive &&
      (category.appliesTo === 'both' || category.appliesTo === draft.type),
  );
  const { found, ambiguous } = pickByName(
    draft.categoryName,
    usable,
    (category) => category.name,
  );
  if (found) {
    return found;
  }
  const options = (ambiguous.length > 0 ? ambiguous : usable).map(
    (category) => category.name,
  );
  return {
    status: 'needs_input',
    missing: 'category',
    message:
      ambiguous.length > 0
        ? `"${draft.categoryName}" puede ser más de una categoría. Pregunta cuál.`
        : `No hay una categoría llamada "${draft.categoryName}". Pregunta cuál de las disponibles usar.`,
    options,
  };
}

function resolveAccount(
  draft: TransactionDraft,
  accounts: AccountDto[],
):
  | { accountId: string; cardId: null; label: string }
  | Extract<DraftResolution, { status: 'needs_input' }> {
  if (draft.type === 'income' && draft.paymentMethod === 'card') {
    return {
      status: 'needs_input',
      missing: 'payment_method',
      message: 'Un ingreso entra en efectivo o a una cuenta de débito.',
      options: ['cash', 'transfer'],
    };
  }
  const wantedType = draft.paymentMethod === 'cash' ? 'cash' : 'debit';
  const usable = accounts.filter(
    (account) => account.isActive && account.type === wantedType,
  );
  const fail = (
    message: string,
    options: AccountDto[],
  ): Extract<DraftResolution, { status: 'needs_input' }> => ({
    status: 'needs_input',
    missing: 'account',
    message,
    options: options.map((account) => account.name),
  });

  if (draft.accountName) {
    const { found, ambiguous } = pickByName(
      draft.accountName,
      usable,
      (account) => account.name,
    );
    if (found) {
      return { accountId: found.id, cardId: null, label: found.name };
    }
    return fail(
      `No encontré la cuenta "${draft.accountName}". Pregunta cuál usar.`,
      ambiguous.length > 0 ? ambiguous : usable,
    );
  }
  if (usable.length === 1) {
    return { accountId: usable[0].id, cardId: null, label: usable[0].name };
  }
  return fail(
    usable.length === 0
      ? `El usuario no tiene una cuenta de ${wantedType === 'cash' ? 'efectivo' : 'débito'} activa.`
      : 'Tiene varias cuentas. Pregunta con cuál pagó.',
    usable,
  );
}

function resolveCard(
  draft: TransactionDraft,
  accounts: AccountDto[],
):
  | { accountId: null; cardId: string; label: string }
  | Extract<DraftResolution, { status: 'needs_input' }> {
  if (draft.type === 'income') {
    return {
      status: 'needs_input',
      missing: 'payment_method',
      message: 'Un ingreso entra en efectivo o a una cuenta de débito.',
      options: ['cash', 'transfer'],
    };
  }
  const cards: CardOption[] = accounts
    .filter((account) => account.isActive)
    .flatMap((account) =>
      account.cards.map((card) => ({
        id: card.id,
        accountId: account.id,
        alias: card.alias,
        last4: card.last4,
      })),
    );
  const fail = (
    message: string,
    options: CardOption[],
  ): Extract<DraftResolution, { status: 'needs_input' }> => ({
    status: 'needs_input',
    missing: 'card',
    message,
    options: options.map(cardLabel),
  });

  if (draft.cardName) {
    const digits = draft.cardName.replace(/\D/g, '');
    const byLast4 =
      digits.length === 4 ? cards.filter((card) => card.last4 === digits) : [];
    const picked =
      byLast4.length === 1
        ? { found: byLast4[0], ambiguous: [] as CardOption[] }
        : pickByName(draft.cardName, cards, (card) => card.alias);
    if (picked.found) {
      return {
        accountId: null,
        cardId: picked.found.id,
        label: picked.found.alias,
      };
    }
    return fail(
      `No encontré la tarjeta "${draft.cardName}". Pregunta cuál usar.`,
      picked.ambiguous.length > 0 ? picked.ambiguous : cards,
    );
  }
  if (cards.length === 1) {
    return { accountId: null, cardId: cards[0].id, label: cards[0].alias };
  }
  return fail(
    cards.length === 0
      ? 'El usuario no tiene tarjetas registradas.'
      : 'Tiene varias tarjetas. Pregunta con cuál pagó.',
    cards,
  );
}
