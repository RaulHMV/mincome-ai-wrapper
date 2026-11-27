import { Injectable } from '@nestjs/common';
import { BackendHttpClient } from '../backend-client/backend-http.client';
import { BACKEND_ROUTES } from '../backend-client/backend-routes';
import type {
  BalanceSummary,
  BudgetDto,
  CardDto,
  Page,
  PocketDto,
  RecurringTransactionDto,
  TransactionDto,
  TransactionFilters,
} from './finance.types';

/** Read-only facade over mincome-backend's public API, always as the user. */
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
