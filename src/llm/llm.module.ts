import { Module } from '@nestjs/common';
import { chatModelProvider, CHAT_MODEL } from './chat-model.provider';
import { McpToolsClient } from './mcp-tools.client';

@Module({
  providers: [chatModelProvider, McpToolsClient],
  exports: [CHAT_MODEL, McpToolsClient],
})
export class LlmModule {}
