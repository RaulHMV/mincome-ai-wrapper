import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { QuotaService, type QuotaOverview } from './quota.service';

@Controller('quota')
export class QuotaController {
  constructor(private readonly quotaService: QuotaService) {}

  /** Current month's assistant usage, so the UI can show remaining quota. */
  @Get()
  getCurrent(@CurrentUser() user: AuthenticatedUser): Promise<QuotaOverview> {
    return this.quotaService.getOverview(user);
  }
}
