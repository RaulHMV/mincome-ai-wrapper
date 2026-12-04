import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Response } from 'express';
import { UserTokenGuard } from '../auth/guards/user-token.guard';
import type { AuthenticatedRequest } from '../auth/types/authenticated-user.type';
import { formatIsoDate } from '../common/utils/date.utils';
import type { AppConfigService } from '../config/app-config.type';
import { FinanceApi } from '../finance/finance.api';
import { createMcpServer } from './mcp-server.factory';

const METHOD_NOT_ALLOWED_BODY = {
  jsonrpc: '2.0',
  error: { code: -32000, message: 'Method not allowed (stateless server)' },
  id: null,
};

/**
 * MCP server over stateless Streamable HTTP, for local debugging with MCP
 * clients. The chat flow does not use it: it talks to the same server
 * in-process. Same protection as `/v1/chat` (caller key + user token).
 */
@UseGuards(UserTokenGuard)
@Controller('mcp')
export class McpController {
  private readonly logger = new Logger(McpController.name);
  private readonly timeZone: string;

  constructor(
    private readonly financeApi: FinanceApi,
    @Inject(ConfigService) config: AppConfigService,
  ) {
    this.timeZone = config.get('APP_TIME_ZONE', { infer: true });
  }

  @Post()
  async handle(
    @Req() request: AuthenticatedRequest,
    @Res() response: Response,
  ): Promise<void> {
    const server = createMcpServer({
      financeApi: this.financeApi,
      accessToken: request.user.accessToken,
      today: formatIsoDate(new Date(), this.timeZone),
    });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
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
