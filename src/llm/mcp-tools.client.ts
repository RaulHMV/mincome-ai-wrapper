import { Injectable } from '@nestjs/common';
import type { StructuredToolInterface } from '@langchain/core/tools';
import { loadMcpTools } from '@langchain/mcp-adapters';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { FinanceApi } from '../finance/finance.api';
import type { Block } from '../mcp/blocks';
import { createMcpServer } from '../mcp/mcp-server.factory';

const MCP_SERVER_NAME = 'mincome';
const MCP_CLIENT_INFO = { name: 'mincome-ai-wrapper', version: '0.2.0' };

export interface McpToolsContext {
  accessToken: string;
  /** The user's today (YYYY-MM-DD), used by the tools that compute dates. */
  today: string;
  /** Gets what each tool leaves for the user to see, in the order they run. */
  onBlock?: (block: Block) => void;
}

/**
 * Exposes the MCP server's tools as LangChain tools without a network hop: the
 * server is built for this request (bound to the user's token) and linked to an
 * MCP client through an in-memory transport. Both ends are always closed.
 */
@Injectable()
export class McpToolsClient {
  constructor(private readonly financeApi: FinanceApi) {}

  async withTools<T>(
    { accessToken, today, onBlock }: McpToolsContext,
    callback: (tools: StructuredToolInterface[]) => Promise<T>,
  ): Promise<T> {
    const server = createMcpServer(
      { financeApi: this.financeApi, accessToken, today },
      onBlock,
    );
    const client = new Client(MCP_CLIENT_INFO);
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();

    try {
      await server.connect(serverTransport);
      // @langchain/mcp-adapters needs the v2 client; it speaks the same JSON-RPC as the v1 server.
      await client.connect(
        clientTransport as unknown as Parameters<Client['connect']>[0],
      );
      const tools = await loadMcpTools(MCP_SERVER_NAME, client, {
        throwOnLoadError: true,
        prefixToolNameWithServerName: false,
      });
      return await callback(tools);
    } finally {
      await client.close().catch(() => undefined);
      await server.close().catch(() => undefined);
    }
  }
}
