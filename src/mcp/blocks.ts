import type {
  AccountDto,
  AlertDto,
  BalanceProjection,
  BudgetDto,
  CalendarDto,
  CardDto,
  DashboardDto,
  MovementPage,
  PocketDto,
} from '../finance/finance.types';
import type { CategorySpending } from '../finance/spending-by-category';

/**
 * Data the chat shows next to the answer as a table or a chart. The frontend
 * picks the component from `type` (docs/bloques.md); the model never sees or
 * writes it, so the numbers are always the backend's.
 */
export type Block =
  | {
      type: 'monthSummary';
      data: Pick<DashboardDto, 'month' | 'summary' | 'credit'>;
    }
  | { type: 'netWorthHistory'; data: DashboardDto['netWorthHistory'] }
  | { type: 'accounts'; data: AccountDto[] }
  | {
      type: 'movements';
      data: Pick<MovementPage, 'items' | 'summary' | 'total'>;
    }
  | {
      type: 'spendingByCategory';
      data: {
        from: string;
        to: string;
        total: number;
        categories: CategorySpending[];
      };
    }
  | { type: 'budgets'; data: BudgetDto[] }
  | { type: 'alerts'; data: AlertDto[] }
  | { type: 'cards'; data: CardDto[] }
  | { type: 'pockets'; data: PocketDto[] }
  | { type: 'calendarEvents'; data: CalendarDto['events'] }
  | { type: 'balanceProjection'; data: BalanceProjection };
