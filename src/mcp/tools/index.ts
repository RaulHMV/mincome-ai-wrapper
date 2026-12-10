import { getBalanceTool } from './get-balance.tool';
import { getCalendarTool } from './get-calendar.tool';
import { getMonthSummaryTool } from './get-month-summary.tool';
import { getNetWorthHistoryTool } from './get-net-worth-history.tool';
import { getSpendingByCategoryTool } from './get-spending-by-category.tool';
import { listBudgetAlertsTool } from './list-budget-alerts.tool';
import { listBudgetStatusTool } from './list-budget-status.tool';
import { listCardsTool } from './list-cards.tool';
import { listPocketsTool } from './list-pockets.tool';
import { projectBalanceTool } from './project-balance.tool';
import { recommendCardTool } from './recommend-card.tool';
import { searchMovementsTool } from './search-movements.tool';
import type { FinancialTool } from './tool.types';

/** Register new tools here; the MCP server exposes exactly this list. */
export const FINANCIAL_TOOLS: readonly FinancialTool[] = [
  getMonthSummaryTool,
  getBalanceTool,
  getNetWorthHistoryTool,
  searchMovementsTool,
  getSpendingByCategoryTool,
  listBudgetStatusTool,
  listBudgetAlertsTool,
  listCardsTool,
  recommendCardTool,
  listPocketsTool,
  getCalendarTool,
  projectBalanceTool,
];
