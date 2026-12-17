import type { AccountDto, CategoryDto } from './finance.types';
import {
  normalizeName,
  resolveDraft,
  type TransactionDraft,
} from './transaction-draft';

const CATEGORIES: CategoryDto[] = [
  { id: 1, name: 'Comida', icon: null, appliesTo: 'expense', isActive: true },
  {
    id: 2,
    name: 'Transporte',
    icon: null,
    appliesTo: 'expense',
    isActive: true,
  },
  { id: 3, name: 'Salud', icon: null, appliesTo: 'expense', isActive: true },
  {
    id: 4,
    name: 'Salud mental',
    icon: null,
    appliesTo: 'expense',
    isActive: true,
  },
  { id: 5, name: 'Nómina', icon: null, appliesTo: 'income', isActive: true },
  { id: 6, name: 'Otros', icon: null, appliesTo: 'both', isActive: true },
  { id: 7, name: 'Viejos', icon: null, appliesTo: 'expense', isActive: false },
];

const CASH = {
  id: 'cash-1',
  name: 'Efectivo',
  type: 'cash',
  isActive: true,
  cards: [],
};
const NOMINA = {
  id: 'debit-1',
  name: 'Nómina Santander',
  type: 'debit',
  isActive: true,
  cards: [
    { id: 'card-d', alias: 'Nómina Santander', last4: '7712', type: 'debit' },
  ],
};
const AHORRO = {
  id: 'debit-2',
  name: 'Ahorro BBVA',
  type: 'debit',
  isActive: true,
  cards: [],
};
const CREDITO = {
  id: 'credit-1',
  name: 'Platinum',
  type: 'credit',
  isActive: true,
  cards: [{ id: 'card-c', alias: 'Platinum', last4: '4401', type: 'credit' }],
};
const ACCOUNTS = [CASH, NOMINA, AHORRO, CREDITO] as AccountDto[];

const BASE: TransactionDraft = {
  type: 'expense',
  amount: 250,
  concept: 'Tacos',
  categoryName: 'comida',
  paymentMethod: 'cash',
  date: '2026-03-10',
};

function resolve(changes: Partial<TransactionDraft>, accounts = ACCOUNTS) {
  return resolveDraft({ ...BASE, ...changes }, CATEGORIES, accounts);
}

describe('normalizeName', () => {
  it('ignores case, accents, punctuation and spacing', () => {
    expect(normalizeName('  Nómina  Santander! ')).toBe('nomina santander');
  });
});

describe('resolveDraft', () => {
  it('turns a cash expense into the body of POST /transactions', () => {
    expect(resolve({ merchant: 'Tacos El Güero' })).toEqual({
      status: 'ready',
      body: {
        type: 'expense',
        subtype: 'variable',
        categoryId: 1,
        amount: 250,
        date: '2026-03-10',
        time: null,
        concept: 'Tacos',
        merchant: 'Tacos El Güero',
        notes: null,
        paymentMethod: 'cash',
        cardId: null,
        accountId: 'cash-1',
      },
      preview: {
        type: 'expense',
        amount: 250,
        concept: 'Tacos',
        category: 'Comida',
        paymentMethod: 'cash',
        paidWith: 'Efectivo',
        date: '2026-03-10',
        merchant: 'Tacos El Güero',
      },
    });
  });

  describe('category', () => {
    it('matches without accents or capital letters', () => {
      expect(resolve({ type: 'income', categoryName: 'NOMINA' })).toMatchObject(
        {
          status: 'ready',
          body: { categoryId: 5, type: 'income' },
        },
      );
    });

    it('accepts a category that applies to both', () => {
      expect(resolve({ categoryName: 'otros' })).toMatchObject({
        status: 'ready',
        body: { categoryId: 6 },
      });
    });

    it('prefers the exact name over a longer one that contains it', () => {
      expect(resolve({ categoryName: 'Salud' })).toMatchObject({
        status: 'ready',
        body: { categoryId: 3 },
      });
    });

    it('asks when the name fits more than one category', () => {
      expect(resolve({ categoryName: 'sal' })).toMatchObject({
        status: 'needs_input',
        missing: 'category',
        options: ['Salud', 'Salud mental'],
      });
    });

    it('offers only usable categories when there is no match', () => {
      expect(resolve({ categoryName: 'mascotas' })).toMatchObject({
        status: 'needs_input',
        missing: 'category',
        options: ['Comida', 'Transporte', 'Salud', 'Salud mental', 'Otros'],
      });
    });

    it('does not use an income category for an expense', () => {
      expect(resolve({ categoryName: 'nomina' })).toMatchObject({
        status: 'needs_input',
        missing: 'category',
      });
    });
  });

  describe('cash and transfer', () => {
    it('uses the only cash account without asking', () => {
      expect(resolve({})).toMatchObject({ body: { accountId: 'cash-1' } });
    });

    it('asks which debit account when there are several', () => {
      expect(resolve({ paymentMethod: 'transfer' })).toMatchObject({
        status: 'needs_input',
        missing: 'account',
        options: ['Nómina Santander', 'Ahorro BBVA'],
      });
    });

    it('picks the debit account the user named', () => {
      expect(
        resolve({ paymentMethod: 'transfer', accountName: 'ahorro' }),
      ).toMatchObject({
        status: 'ready',
        body: { paymentMethod: 'transfer', accountId: 'debit-2', cardId: null },
        preview: { paidWith: 'Ahorro BBVA' },
      });
    });

    it('does not offer a credit account as a transfer source', () => {
      expect(
        resolve({ paymentMethod: 'transfer', accountName: 'platinum' }),
      ).toMatchObject({ status: 'needs_input', missing: 'account' });
    });

    it('says so when there is no account of that type', () => {
      expect(resolve({}, [NOMINA, AHORRO] as AccountDto[])).toMatchObject({
        status: 'needs_input',
        missing: 'account',
        options: [],
      });
    });

    it('ignores inactive accounts', () => {
      const closed = { ...CASH, isActive: false } as AccountDto;
      expect(resolve({}, [closed, NOMINA] as AccountDto[])).toMatchObject({
        status: 'needs_input',
        missing: 'account',
      });
    });
  });

  describe('card', () => {
    it('asks which card when there are several', () => {
      expect(resolve({ paymentMethod: 'card' })).toMatchObject({
        status: 'needs_input',
        missing: 'card',
        options: ['Nómina Santander (••7712)', 'Platinum (••4401)'],
      });
    });

    it('finds the card by alias or by its last 4 digits', () => {
      for (const cardName of ['platinum', '4401', 'termina en 4401']) {
        expect(resolve({ paymentMethod: 'card', cardName })).toMatchObject({
          status: 'ready',
          body: { paymentMethod: 'card', cardId: 'card-c', accountId: null },
          preview: { paidWith: 'Platinum' },
        });
      }
    });

    it('uses the only card without asking', () => {
      expect(
        resolve({ paymentMethod: 'card' }, [CASH, CREDITO] as AccountDto[]),
      ).toMatchObject({ status: 'ready', body: { cardId: 'card-c' } });
    });

    it('says so when the user has no cards', () => {
      expect(
        resolve({ paymentMethod: 'card' }, [CASH] as AccountDto[]),
      ).toMatchObject({ status: 'needs_input', missing: 'card', options: [] });
    });
  });

  it('never takes an income by card', () => {
    expect(
      resolve({
        type: 'income',
        categoryName: 'nomina',
        paymentMethod: 'card',
      }),
    ).toMatchObject({ status: 'needs_input', missing: 'payment_method' });
  });
});
