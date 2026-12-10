import type { z } from 'zod';
import type { FinanceApi } from '../../finance/finance.api';
import type { Block } from '../blocks';

/** Everything a tool needs to act on behalf of the authenticated user. */
export interface ToolContext {
  financeApi: FinanceApi;
  accessToken: string;
  /** The user's today (YYYY-MM-DD). */
  today: string;
}

export interface ToolOutput {
  /** What the model reads: only what it needs to answer. */
  data: unknown;
  /** What the user sees next to the answer; none when there is nothing to show. */
  block?: Block;
}

export interface FinancialTool<TShape extends z.ZodRawShape = z.ZodRawShape> {
  /** snake_case, verb + object (project naming convention for MCP tools). */
  name: string;
  /** Read by the model to decide when to call the tool. */
  description: string;
  inputSchema: TShape;
  execute(
    context: ToolContext,
    input: z.infer<z.ZodObject<TShape>>,
  ): Promise<ToolOutput>;
}

/** Keeps the input type inferred from the schema inside each tool file. */
export function defineTool<TShape extends z.ZodRawShape>(
  tool: FinancialTool<TShape>,
): FinancialTool<TShape> {
  return tool;
}
