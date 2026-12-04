import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserTokenGuard } from '../auth/guards/user-token.guard';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { ChatbotFacade } from './chatbot.facade';
import { chatRequestSchema, type ChatRequestDto } from './dto/chat-request.dto';
import type { ChatResponse } from './types/chat.types';

/** Called by mincome-backend only (caller guard + the user's forwarded token). */
@UseGuards(UserTokenGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatbotFacade: ChatbotFacade) {}

  /** CU-57: one assistant turn. */
  @Post()
  @HttpCode(HttpStatus.OK)
  chat(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: chatRequestSchema }) dto: ChatRequestDto,
  ): Promise<ChatResponse> {
    return this.chatbotFacade.processQuery(user, dto);
  }
}
