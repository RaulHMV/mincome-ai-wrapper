import { Injectable } from '@nestjs/common';
import { BackendHttpClient } from '../backend-client/backend-http.client';
import type { Paginated } from '../backend-client/backend-client.types';
import { BACKEND_ROUTES } from '../backend-client/backend-routes';
import type { PaginationQuery } from './dto/pagination-query.dto';
import type {
  ChatMessage,
  Conversation,
  NewChatMessage,
} from './types/conversation.types';

/** Persistence of `conversaciones_chat` and `mensajes_chat` through mincome-backend. */
@Injectable()
export class ConversationsRepository {
  constructor(private readonly http: BackendHttpClient) {}

  findAll(
    accessToken: string,
    pagination: PaginationQuery,
  ): Promise<Paginated<Conversation>> {
    return this.http.get(BACKEND_ROUTES.conversations, accessToken, {
      ...pagination,
    });
  }

  create(accessToken: string, title?: string): Promise<Conversation> {
    return this.http.post(BACKEND_ROUTES.conversations, accessToken, {
      title,
    });
  }

  findMessages(
    accessToken: string,
    conversationId: string,
    pagination: PaginationQuery,
  ): Promise<Paginated<ChatMessage>> {
    return this.http.get(
      BACKEND_ROUTES.conversationMessages(conversationId),
      accessToken,
      { ...pagination, order: 'desc' },
    );
  }

  appendMessages(
    accessToken: string,
    conversationId: string,
    messages: NewChatMessage[],
  ): Promise<ChatMessage[]> {
    return this.http.post(
      BACKEND_ROUTES.conversationMessages(conversationId),
      accessToken,
      { messages },
    );
  }
}
