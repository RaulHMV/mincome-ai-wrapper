import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module';
import { LlmModule } from '../llm/llm.module';
import { QuotaModule } from '../quota/quota.module';
import { ChatController } from './chat.controller';
import { ChatbotFacade } from './chatbot.facade';
import { ActionSelectorService } from './services/action-selector.service';
import { ResponseComposerService } from './services/response-composer.service';
import { ToolExecutorService } from './services/tool-executor.service';

@Module({
  imports: [LlmModule, QuotaModule, ConversationsModule],
  controllers: [ChatController],
  providers: [
    ChatbotFacade,
    ActionSelectorService,
    ToolExecutorService,
    ResponseComposerService,
  ],
})
export class ChatModule {}
