import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/types/authenticated-user.type';
import { FinanceApi } from '../finance/finance.api';
import { createMcpServer } from './mcp-server.factory';

const METHOD_NOT_ALLOWED_BODY = {
  jsonrpc: '2.0',
  error: { code: -32000, message: 'Method not allowed (stateless server)' },
  id: null,
};

/**
 * MCP server (Streamable HTTP, stateless). Protected by the global JWT guard:
 * the LangChain client forwards the end user's token, and tools call
 * mincome-backend with it — never the database directly (RNF2).
 */
@SkipThrottle()
@Controller('mcp')
export class McpController {
  private readonly logger = new Logger(McpController.name);

  constructor(private readonly financeApi: FinanceApi) {}

  @Post()
  async handle(
    @Req() request: AuthenticatedRequest,
    @Res() response: Response,
  ): Promise<void> {
    const server = createMcpServer({
      financeApi: this.financeApi,
      accessToken: request.user.accessToken,
    });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    response.on('close', () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
    } catch (error) {
      this.logger.error('MCP request failed', error);
      if (!response.headersSent) {
        response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal server error' },
          id: null,
        });
      }
    }
  }

  @Get()
  @HttpCode(HttpStatus.METHOD_NOT_ALLOWED)
  rejectGet() {
    return METHOD_NOT_ALLOWED_BODY;
  }

  @Delete()
  @HttpCode(HttpStatus.METHOD_NOT_ALLOWED)
  rejectDelete() {
    return METHOD_NOT_ALLOWED_BODY;
  }
}
