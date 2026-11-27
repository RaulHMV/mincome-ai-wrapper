import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { COGNITO_VERIFIER } from '../auth/cognito-verifier.provider';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AppConfigService } from '../config/app-config.type';
import { FinanceApi } from '../finance/finance.api';
import { McpController } from '../mcp/mcp.controller';
import { McpToolsClient } from './mcp-tools.client';

const VALID_TOKEN = 'valid-token';

/** Integration: LangChain MCP adapter ⇄ our /mcp endpoint over real HTTP. */
describe('McpToolsClient (against the /mcp endpoint)', () => {
  let app: INestApplication;
  let client: McpToolsClient;
  const getBalanceSummary = jest.fn().mockResolvedValue({ totalBalance: 42 });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [McpController],
      providers: [
        { provide: FinanceApi, useValue: { getBalanceSummary } },
        {
          provide: COGNITO_VERIFIER,
          useValue: {
            verify: (token: string) =>
              token === VALID_TOKEN
                ? Promise.resolve({ sub: 'user-1', username: 'ana' })
                : Promise.reject(new Error('invalid token')),
          },
        },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    await app.listen(0);
    const config = { get: () => `${getBaseUrl(app)}/mcp` };
    client = new McpToolsClient(config as unknown as AppConfigService);
  });

  afterAll(() => app.close());

  it('loads the tools and runs them with the forwarded user token', async () => {
    const output = await client.withTools(VALID_TOKEN, async (tools) => {
      const getBalance = tools.find((tool) => tool.name === 'get_balance');
      return getBalance?.invoke({ period: 'year' });
    });

    expect(getBalanceSummary).toHaveBeenCalledWith(VALID_TOKEN, 'year');
    expect(JSON.stringify(output)).toContain('42');
  });

  it('fails when the token is rejected by the MCP server', async () => {
    await expect(
      client.withTools('bad-token', () => Promise.resolve('unreachable')),
    ).rejects.toThrow();
  });
});

function getBaseUrl(app: INestApplication): string {
  const address = app.getHttpServer().address() as { port: number };
  return `http://127.0.0.1:${address.port}`;
}
