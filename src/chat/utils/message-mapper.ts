import {
  AIMessage,
  HumanMessage,
  type BaseMessage,
} from '@langchain/core/messages';
import type { ChatMessage } from '../../conversations/types/conversation.types';

/** Maps stored messages to LangChain messages. Stored system messages are not replayed. */
export function toLangChainMessages(history: ChatMessage[]): BaseMessage[] {
  return history.flatMap((message): BaseMessage[] => {
    switch (message.role) {
      case 'user':
        return [new HumanMessage(message.content)];
      case 'assistant':
        return [new AIMessage(message.content)];
      default:
        return [];
    }
  });
}
