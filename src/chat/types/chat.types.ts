import type { ToolCall } from '@langchain/core/messages';
import type { TokenUsage } from '../../llm/token-usage';

export interface ActionSelection {
  toolCalls: ToolCall[];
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

/** Result of the LangChain pipeline, before persistence. */
export interface AssistantTurn {
  reply: string;
  toolsUsed: string[];
  isFallback: boolean;
  usage: TokenUsage;
}

/** Body returned by `POST /chat`. */
export interface ChatReply extends AssistantTurn {
  conversationId: string;
  disclaimer: string;
}
