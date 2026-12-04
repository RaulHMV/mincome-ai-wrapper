import { Module } from '@nestjs/common';
import { FinanceApi } from './finance.api';

@Module({
  providers: [FinanceApi],
  exports: [FinanceApi],
})
export class FinanceModule {}
