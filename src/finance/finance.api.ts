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
    accessToken: string,
    date?: string,
  ): Promise<BalanceSummary> {
    return this.http.get(BACKEND_ROUTES.balancesSummary, accessToken, {
      date,
    });
  }

  listTransactions(
    accessToken: string,
    filters: TransactionFilters,
  ): Promise<Page<TransactionDto>> {
    return this.http.get(BACKEND_ROUTES.transactions, accessToken, {
      ...filters,
    });
  }

  listCategories(
    accessToken: string,
    appliesTo: FlowType,
  ): Promise<CategoryDto[]> {
    return this.http.get(BACKEND_ROUTES.categories, accessToken, { appliesTo });
  }

  listAccounts(accessToken: string): Promise<AccountDto[]> {
    return this.http.get(BACKEND_ROUTES.accounts, accessToken);
  }

  /** A fresh key per call: the chat turn only makes one, after the user confirmed. */
  createTransaction(
    accessToken: string,
    body: CreateTransactionBody,
    idempotencyKey: string = randomUUID(),
  ): Promise<TransactionDto> {
    return this.http.post(
      BACKEND_ROUTES.transactions,
      accessToken,
      body,
      idempotencyKey,
    );
  }

  listBudgets(accessToken: string, month?: string): Promise<BudgetDto[]> {
    return this.http.get(BACKEND_ROUTES.budgets, accessToken, { month });
  }

  listCards(accessToken: string): Promise<CardDto[]> {
    return this.http.get(BACKEND_ROUTES.cards, accessToken);
  }

  listPockets(accessToken: string): Promise<PocketDto[]> {
    return this.http.get(BACKEND_ROUTES.pockets, accessToken);
  }

  listRecurringTransactions(
    accessToken: string,
  ): Promise<RecurringTransactionDto[]> {
    return this.http.get(BACKEND_ROUTES.recurringTransactions, accessToken);
  }
}
