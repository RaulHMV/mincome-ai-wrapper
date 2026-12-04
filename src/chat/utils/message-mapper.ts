import {
  AIMessage,
  HumanMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import type { ChatHistoryItem } from '../dto/chat-request.dto';

/** Maps the history sent by the backend to LangChain messages. */
export function toLangChainMessages(
  history: readonly ChatHistoryItem[],
): BaseMessage[] {
  return history.map((item) =>
    item.role === 'user'
      ? new HumanMessage(item.content)
      : new AIMessage(item.content),
  );
}
