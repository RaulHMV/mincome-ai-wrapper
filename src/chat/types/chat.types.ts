import type { ToolCall } from '@langchain/core/messages';
import type { TokenUsage } from '../../llm/token-usage';

export interface ActionSelection {
  /** The single tool the model chose, or null when no tool applies. */
  toolCall: ToolCall | null;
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
  /** The tool used, or `none` when the question did not match any tool. */
  strategy: string;
  toolsUsed: string[];
  usage: TokenUsage;
}

export const NO_TOOL_STRATEGY = 'none';
