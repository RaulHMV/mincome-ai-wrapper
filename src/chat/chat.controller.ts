import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { PremiumGuard } from '../auth/guards/premium.guard';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { ChatbotFacade } from './chatbot.facade';
import { sendMessageSchema, type SendMessageDto } from './dto/send-message.dto';
import type { ChatReply } from './types/chat.types';

@UseGuards(PremiumGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatbotFacade: ChatbotFacade) {}

  /** CU-57: send a message to the assistant. Opens a conversation when none is given. */
  @Post()
  @HttpCode(HttpStatus.OK)
  sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: sendMessageSchema }) dto: SendMessageDto,
  ): Promise<ChatReply> {
    return this.chatbotFacade.processQuery(user, dto);
  }
}
