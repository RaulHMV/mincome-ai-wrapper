import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { McpController } from './mcp.controller';

@Module({
  imports: [FinanceModule],
  controllers: [McpController],
})
export class McpModule {}
