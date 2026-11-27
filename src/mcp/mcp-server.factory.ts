import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { BackendRequestError } from '../common/errors/backend-request.error';
import { getErrorMessage } from '../common/utils/error.utils';
import { FINANCIAL_TOOLS } from './tools';
import type { FinancialTool, ToolContext } from './tools/tool.types';

export const MCP_SERVER_INFO = { name: 'mincome-mcp', version: '0.1.0' };

/**
 * Builds an MCP server whose tools are bound to one user's token.
 * Created per request (stateless transport), so tokens never leak across users.
 */
export function createMcpServer(context: ToolContext): McpServer {
  const server = new McpServer(MCP_SERVER_INFO);

  for (const tool of FINANCIAL_TOOLS) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: { readOnlyHint: true },
      },
      (input: Record<string, unknown>) => runTool(tool, context, input),
    );
  }

  return server;
}

async function runTool(
  tool: FinancialTool,
  context: ToolContext,
  input: Record<string, unknown>,
): Promise<CallToolResult> {
  try {
    const data = await tool.execute(context, input);
    return { content: [{ type: 'text', text: JSON.stringify(data ?? null) }] };
  } catch (error) {
    return {
      isError: true,
      content: [{ type: 'text', text: JSON.stringify(toToolError(error)) }],
    };
  }
}

/** Gives the model enough to explain the failure without exposing internals. */
function toToolError(error: unknown): { error: string; status?: number } {
  if (error instanceof BackendRequestError) {
    return { error: 'backend_request_failed', status: error.status };
  }

  return { error: getErrorMessage(error) };
}
