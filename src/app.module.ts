import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AuthModule } from './auth/auth.module';
import { BackendClientModule } from './backend-client/backend-client.module';
import { ChatModule } from './chat/chat.module';
import { ApiExceptionFilter } from './common/errors/api-exception.filter';
import { validateEnv } from './config/env.schema';
import { HealthModule } from './health/health.module';
import { McpModule } from './mcp/mcp.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    BackendClientModule,
    AuthModule,
    HealthModule,
    McpModule,
    ChatModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule {}
