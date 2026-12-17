import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { BackendHttpClient } from '../backend-client/backend-http.client';
import { BACKEND_ROUTES } from '../backend-client/backend-routes';
import type {
  AccountDto,
  BalanceSummary,
  BudgetDto,
  CardDto,
  CategoryDto,
  CreateTransactionBody,
  FlowType,
  Page,
  PocketDto,
  RecurringTransactionDto,
  TransactionDto,
  TransactionFilters,
} from './finance.types';

/** Facade over mincome-backend's public API, always as the user. Only `createTransaction` writes. */
@Injectable()
export class FinanceApi {
  constructor(private readonly http: BackendHttpClient) {}

  getBalanceSummary(
    idToken: string,
    date?: string,
  ): Promise<BalanceSummary> {
    return this.http.get(BACKEND_ROUTES.balancesSummary, idToken, {
      date,
    });
  }

  listTransactions(
    idToken: string,
    filters: TransactionFilters,
  ): Promise<Page<TransactionDto>> {
    return this.http.get(BACKEND_ROUTES.transactions, idToken, {
      ...filters,
    });
  }

  listCategories(
    idToken: string,
    appliesTo: FlowType,
  ): Promise<CategoryDto[]> {
    return this.http.get(BACKEND_ROUTES.categories, idToken, { appliesTo });
  }

  listAccounts(idToken: string): Promise<AccountDto[]> {
    return this.http.get(BACKEND_ROUTES.accounts, idToken);
  }

  /** A fresh key per call: the chat turn only makes one, after the user confirmed. */
  createTransaction(
    idToken: string,
    body: CreateTransactionBody,
    idempotencyKey: string = randomUUID(),
  ): Promise<TransactionDto> {
    return this.http.post(
      BACKEND_ROUTES.transactions,
      idToken,
      body,
      idempotencyKey,
    );
  }

  listBudgets(idToken: string, month?: string): Promise<BudgetDto[]> {
    return this.http.get(BACKEND_ROUTES.budgets, idToken, { month });
  }

  listCards(idToken: string): Promise<CardDto[]> {
    return this.http.get(BACKEND_ROUTES.cards, idToken);
  }

  listPockets(idToken: string): Promise<PocketDto[]> {
    return this.http.get(BACKEND_ROUTES.pockets, idToken);
  }

  listRecurringTransactions(
    idToken: string,
  ): Promise<RecurringTransactionDto[]> {
    return this.http.get(BACKEND_ROUTES.recurringTransactions, idToken);
  }
}
