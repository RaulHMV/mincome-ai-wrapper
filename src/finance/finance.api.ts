import { Injectable } from '@nestjs/common';
import { BackendHttpClient } from '../backend-client/backend-http.client';
import type { Paginated } from '../backend-client/backend-client.types';
import { BACKEND_ROUTES } from '../backend-client/backend-routes';
import type {
  BalanceProjection,
  BalanceProjectionRequest,
  BalanceSummary,
  BudgetStatus,
  Card,
  CardRecommendation,
  Pocket,
  SummaryPeriod,
  Transaction,
  TransactionFilters,
} from './finance.types';

/** Read-only facade over the financial endpoints of mincome-backend. */
@Injectable()
export class FinanceApi {
  constructor(private readonly http: BackendHttpClient) {}

  getBalanceSummary(
    accessToken: string,
    period: SummaryPeriod,
  ): Promise<BalanceSummary> {
    return this.http.get(BACKEND_ROUTES.dashboardSummary, accessToken, {
      period,
    });
  }

  listTransactions(
    accessToken: string,
    filters: TransactionFilters,
  ): Promise<Paginated<Transaction>> {
    return this.http.get(BACKEND_ROUTES.transactions, accessToken, {
      ...filters,
    });
  }

  getBudgetsStatus(accessToken: string): Promise<BudgetStatus[]> {
    return this.http.get(BACKEND_ROUTES.budgetsStatus, accessToken);
  }

  listCards(accessToken: string): Promise<Card[]> {
    return this.http.get(BACKEND_ROUTES.cards, accessToken);
  }

  getCardRecommendation(
    accessToken: string,
    purchaseDate?: string,
  ): Promise<CardRecommendation> {
    return this.http.get(BACKEND_ROUTES.cardRecommendation, accessToken, {
      purchaseDate,
    });
  }

  listPockets(accessToken: string): Promise<Pocket[]> {
    return this.http.get(BACKEND_ROUTES.pockets, accessToken);
  }

  projectBalance(
    accessToken: string,
    request: BalanceProjectionRequest,
  ): Promise<BalanceProjection> {
    return this.http.post(
      BACKEND_ROUTES.balanceProjection,
      accessToken,
      request,
    );
  }
}
