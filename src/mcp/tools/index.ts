import { createTransactionTool } from './create-transaction.tool';
import { getBalanceTool } from './get-balance.tool';
import { listBudgetStatusTool } from './list-budget-status.tool';
import { listCardsTool } from './list-cards.tool';
import { listPocketsTool } from './list-pockets.tool';
import { listTransactionsTool } from './list-transactions.tool';
import { projectBalanceTool } from './project-balance.tool';
import { recommendCardTool } from './recommend-card.tool';
import type { FinancialTool } from './tool.types';

/** Register new tools here; the MCP server exposes exactly this list. */
export const FINANCIAL_TOOLS: readonly FinancialTool[] = [
  getBalanceTool,
  listTransactionsTool,
  listBudgetStatusTool,
  listCardsTool,
  recommendCardTool,
  listPocketsTool,
  projectBalanceTool,
  createTransactionTool,
];
