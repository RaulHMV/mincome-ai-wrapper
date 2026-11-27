export type MessageRole = 'user' | 'assistant' | 'system';

export interface Conversation {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: number;
  conversationId: string;
  role: MessageRole;
  content: string;
  strategyUsed: string | null;
  inputTokens: number;
  outputTokens: number;
  createdAt: string;
}

export type NewChatMessage = Pick<ChatMessage, 'role' | 'content'> &
  Partial<Pick<ChatMessage, 'strategyUsed' | 'inputTokens' | 'outputTokens'>>;
