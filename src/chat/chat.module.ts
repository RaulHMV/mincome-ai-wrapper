import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { LlmModule } from '../llm/llm.module';
import { ChatController } from './chat.controller';
import { ChatbotFacade } from './chatbot.facade';
import { ActionSelectorService } from './services/action-selector.service';
import { CategoryCatalogService } from './services/category-catalog.service';
import { ResponseComposerService } from './services/response-composer.service';
import { ToolExecutorService } from './services/tool-executor.service';

@Module({
  imports: [FinanceModule, LlmModule],
  controllers: [ChatController],
  providers: [
    ChatbotFacade,
    CategoryCatalogService,
    ActionSelectorService,
    ToolExecutorService,
    ResponseComposerService,
  ],
})
export class ChatModule {}
