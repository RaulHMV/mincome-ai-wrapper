import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { chatModelProvider, CHAT_MODEL } from './chat-model.provider';
import { McpToolsClient } from './mcp-tools.client';

@Module({
  imports: [FinanceModule],
  providers: [chatModelProvider, McpToolsClient],
  exports: [CHAT_MODEL, McpToolsClient],
})
export class LlmModule {}
