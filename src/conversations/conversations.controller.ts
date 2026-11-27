import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import type { Paginated } from '../backend-client/backend-client.types';
import { ConversationsService } from './conversations.service';
import {
  conversationIdSchema,
  createConversationSchema,
  type CreateConversationDto,
} from './dto/create-conversation.dto';
import {
  paginationQuerySchema,
  type PaginationQuery,
} from './dto/pagination-query.dto';
import type { ChatMessage, Conversation } from './types/conversation.types';

@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  /** CU-66: previous conversations. */
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query({ schema: paginationQuerySchema }) pagination: PaginationQuery,
  ): Promise<Paginated<Conversation>> {
    return this.conversationsService.list(user, pagination);
  }

  /** CU-65: start a new conversation. */
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: createConversationSchema }) dto: CreateConversationDto,
  ): Promise<Conversation> {
    return this.conversationsService.create(user, dto.title);
  }

  @Get(':conversationId/messages')
  listMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('conversationId', { schema: conversationIdSchema })
    conversationId: string,
    @Query({ schema: paginationQuerySchema }) pagination: PaginationQuery,
  ): Promise<Paginated<ChatMessage>> {
    return this.conversationsService.listMessages(
      user,
      conversationId,
      pagination,
    );
  }
}
