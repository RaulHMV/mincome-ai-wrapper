import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { BackendRequestError } from '../common/errors/backend-request.error';
import { ToolInputError } from '../common/errors/tool-input.error';
import type { Block } from './blocks';
import { FINANCIAL_TOOLS } from './tools';
import type { FinancialTool, ToolContext } from './tools/tool.types';

const rejectionSchema = z.object({
  error: z.object({
    message: z.string(),
    fields: z.record(z.string(), z.string()).nullish(),
  }),
});

export const MCP_SERVER_INFO = { name: 'mincome-mcp', version: '0.2.0' };

/** JSON returned in an `isError` tool result; ToolExecutorService maps it to HTTP errors. */
export type ToolErrorPayload =
  | {
      error: 'backend_request_failed';
      status: number;
      /** The backend's own explanation of a 4xx, written for the user. */
      message?: string;
      fields?: Record<string, string>;
    }
  | { error: 'backend_unavailable' }
  | { error: 'invalid_input'; message: string };

/**
 * Builds an MCP server whose tools are bound to one user's token and "today".
 * Created per request, so tokens never leak across users.
 */
export function createMcpServer(
  context: ToolContext,
  onBlock?: (block: Block) => void,
): McpServer {
  const server = new McpServer(MCP_SERVER_INFO);

  for (const tool of FINANCIAL_TOOLS) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: { readOnlyHint: true },
      },
      (input: Record<string, unknown>) =>
        runTool(tool, context, input, onBlock),
    );
  }

  return server;
}

async function runTool(
  tool: FinancialTool,
  context: ToolContext,
  input: Record<string, unknown>,
  onBlock?: (block: Block) => void,
): Promise<CallToolResult> {
  try {
    const { data, block } = await tool.execute(context, input);
    if (block) {
      onBlock?.(block);
    }
    return { content: [{ type: 'text', text: JSON.stringify(data ?? null) }] };
  } catch (error) {
    return {
      isError: true,
      content: [{ type: 'text', text: JSON.stringify(toToolError(error)) }],
    };
  }
}

/** Gives the model enough to explain the failure without exposing internals. */
export function toToolError(error: unknown): ToolErrorPayload {
  if (error instanceof BackendRequestError) {
    return {
      error: 'backend_request_failed',
      status: error.status,
      ...readRejection(error),
    };
  }
  if (error instanceof ToolInputError) {
    return { error: 'invalid_input', message: error.message };
  }
  return { error: 'backend_unavailable' };
}

/** Why the backend rejected a request (4xx), from its error envelope. */
function readRejection({ status, responseBody }: BackendRequestError): {
  message?: string;
  fields?: Record<string, string>;
} {
  if (status >= 500) {
    return {};
  }
  const result = rejectionSchema.safeParse(responseBody);
  if (!result.success) {
    return {};
  }
  const { message, fields } = result.data.error;
  return { message, ...(fields && { fields }) };
}
