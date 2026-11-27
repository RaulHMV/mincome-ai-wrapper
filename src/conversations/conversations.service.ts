import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import type { Paginated } from '../backend-client/backend-client.types';
import { ConversationsRepository } from './conversations.repository';
import type { PaginationQuery } from './dto/pagination-query.dto';
import type {
  ChatMessage,
  Conversation,
  NewChatMessage,
} from './types/conversation.types';

const TITLE_MAX_LENGTH = 100;

@Injectable()
export class ConversationsService {
  constructor(private readonly repository: ConversationsRepository) {}

  list(
    user: AuthenticatedUser,
    pagination: PaginationQuery,
  ): Promise<Paginated<Conversation>> {
    return this.repository.findAll(user.accessToken, pagination);
  }

  create(user: AuthenticatedUser, title?: string): Promise<Conversation> {
    return this.repository.create(user.accessToken, title);
  }

  listMessages(
    user: AuthenticatedUser,
    conversationId: string,
    pagination: PaginationQuery,
  ): Promise<Paginated<ChatMessage>> {
    return this.repository.findMessages(
      user.accessToken,
      conversationId,
      pagination,
    );
  }

  /** Returns the given conversation id, or opens a new one titled after the first message. */
  async resolveConversationId(
    user: AuthenticatedUser,
    firstMessage: string,
    conversationId?: string,
  ): Promise<string> {
    if (conversationId) {
      return conversationId;
    }

    const conversation = await this.create(
      user,
      buildTitle(firstMessage, TITLE_MAX_LENGTH),
    );
    return conversation.id;
  }

  /** Last `limit` messages in chronological order, to give the model context. */
  async getRecentHistory(
    user: AuthenticatedUser,
    conversationId: string,
    limit: number,
  ): Promise<ChatMessage[]> {
    if (limit === 0) {
      return [];
    }

    const { items } = await this.listMessages(user, conversationId, {
      page: 1,
      pageSize: limit,
    });
    return [...items].reverse();
  }

  appendMessages(
    user: AuthenticatedUser,
    conversationId: string,
    messages: NewChatMessage[],
  ): Promise<ChatMessage[]> {
    return this.repository.appendMessages(
      user.accessToken,
      conversationId,
      messages,
    );
  }
}

function buildTitle(message: string, maxLength: number): string {
  const normalized = message.replace(/\s+/g, ' ').trim();
  return normalized.length <= maxLength
    ? normalized
    : `${normalized.slice(0, maxLength - 1)}…`;
}
