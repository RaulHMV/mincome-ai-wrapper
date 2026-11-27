import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { MultiServerMCPClient } from '@langchain/mcp-adapters';
import type { AppConfigService } from '../config/app-config.type';

const MCP_SERVER_NAME = 'mincome';

/**
 * Loads the MCP server's tools as LangChain tools. A client is opened per
 * request because the user's token travels in its headers, and it is always
 * closed afterwards.
 */
@Injectable()
export class McpToolsClient {
  private readonly serverUrl: string;

  constructor(@Inject(ConfigService) config: AppConfigService) {
    this.serverUrl = config.get('MCP_SERVER_URL', { infer: true });
  }

  async withTools<T>(
    accessToken: string,
    callback: (tools: StructuredToolInterface[]) => Promise<T>,
  ): Promise<T> {
    const client = new MultiServerMCPClient({
      mcpServers: {
        [MCP_SERVER_NAME]: {
          transport: 'http',
          url: this.serverUrl,
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      },
      prefixToolNameWithServerName: false,
      throwOnLoadError: true,
    });

    try {
      const tools = await client.getTools();
      return await callback(tools);
    } finally {
      await client.close();
    }
  }
}
