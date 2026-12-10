import type { ToolCall } from '@langchain/core/messages';
import type { Block } from '../../mcp/blocks';
import type { TokenUsage } from '../../llm/token-usage';
import type { NoDataReason } from '../no-data.tool';

export interface ActionSelection {
  /** The financial tools the model chose; empty when none applies. */
  toolCalls: ToolCall[];
  /** Why no tool applies; only meaningful without tool calls. */
  noDataReason: NoDataReason;
  usage: TokenUsage;
}

export interface ToolExecutionResult {
  toolName: string;
  args: Record<string, unknown>;
  output: string;
  isError: boolean;
}

export interface ResponseComposition {
  text: string;
  usage: TokenUsage;
}

/** Body of `POST /v1/chat`. */
export interface ChatResponse {
  answer: string;
  /** The first tool used, or `none` when no tool applied. */
  strategy: string;
  toolsUsed: string[];
  /** Tables and charts to show with the answer (docs/bloques.md). */
  blocks: Block[];
  usage: TokenUsage;
}

export const NO_TOOL_STRATEGY = 'none';
