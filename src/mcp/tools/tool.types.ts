import type { z } from 'zod';
import type { FinanceApi } from '../../finance/finance.api';

/** Everything a tool needs to act on behalf of the authenticated user. */
export interface ToolContext {
  financeApi: FinanceApi;
  accessToken: string;
  /** The user's today (YYYY-MM-DD). */
  today: string;
}

export interface FinancialTool<TShape extends z.ZodRawShape = z.ZodRawShape> {
  /** snake_case, verb + object (project naming convention for MCP tools). */
  name: string;
  /** Read by the model to decide when to call the tool. */
  description: string;
  inputSchema: TShape;
  /** False for the tools that write. Defaults to true (read-only). */
  readOnly?: boolean;
  execute(
    context: ToolContext,
    input: z.infer<z.ZodObject<TShape>>,
  ): Promise<unknown>;
}

/** Keeps the input type inferred from the schema inside each tool file. */
export function defineTool<TShape extends z.ZodRawShape>(
  tool: FinancialTool<TShape>,
): FinancialTool<TShape> {
  return tool;
}
