import { Injectable } from '@nestjs/common';
import { BackendHttpClient } from '../backend-client/backend-http.client';
import { BACKEND_ROUTES } from '../backend-client/backend-routes';
import type {
  AccountDto,
  AlertDto,
  BalanceProjection,
  BalanceProjectionQuery,
  BalanceSummary,
  BudgetDto,
  CalendarDto,
  CardDto,
  CategoryDto,
  DashboardDto,
  MovementFilters,
  MovementPage,
  PocketDto,
} from './finance.types';

/** Read-only facade over mincome-backend's public API, always as the user. */
@Injectable()
export class FinanceApi {
  constructor(private readonly http: BackendHttpClient) {}

  getDashboard(accessToken: string, month?: string): Promise<DashboardDto> {
    return this.http.get(BACKEND_ROUTES.dashboard, accessToken, { month });
  }

  getBalanceSummary(
    accessToken: string,
    date?: string,
  ): Promise<BalanceSummary> {
    return this.http.get(BACKEND_ROUTES.balancesSummary, accessToken, {
      date,
    });
  }

  listAccounts(accessToken: string): Promise<AccountDto[]> {
    return this.http.get(BACKEND_ROUTES.accounts, accessToken);
  }

  searchMovements(
    accessToken: string,
    { kind, ...filters }: MovementFilters,
  ): Promise<MovementPage> {
    return this.http.get(BACKEND_ROUTES.movements, accessToken, {
      ...filters,
      // The backend takes one comma-separated value, not a repeated parameter.
      kind: kind?.join(','),
    });
  }

  listCategories(accessToken: string): Promise<CategoryDto[]> {
    return this.http.get(BACKEND_ROUTES.categories, accessToken);
  }

  listBudgets(accessToken: string, month?: string): Promise<BudgetDto[]> {
    return this.http.get(BACKEND_ROUTES.budgets, accessToken, { month });
  }

  listAlerts(accessToken: string): Promise<AlertDto[]> {
    return this.http.get(BACKEND_ROUTES.alerts, accessToken);
  }

  listCards(accessToken: string): Promise<CardDto[]> {
    return this.http.get(BACKEND_ROUTES.cards, accessToken);
  }

  listPockets(accessToken: string): Promise<PocketDto[]> {
    return this.http.get(BACKEND_ROUTES.pockets, accessToken);
  }

  getCalendar(accessToken: string, month?: string): Promise<CalendarDto> {
    return this.http.get(BACKEND_ROUTES.calendar, accessToken, { month });
  }

  projectBalance(
    accessToken: string,
    query: BalanceProjectionQuery,
  ): Promise<BalanceProjection> {
    return this.http.get(BACKEND_ROUTES.balanceProjections, accessToken, {
      ...query,
    });
  }
}
