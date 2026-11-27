import { Injectable } from '@nestjs/common';
import { BackendHttpClient } from '../backend-client/backend-http.client';
import { BACKEND_ROUTES } from '../backend-client/backend-routes';
import type { AiQuota, AiUsageRecord } from './quota.types';

/** Persistence of `cuotas_ia` through mincome-backend (Repository pattern). */
@Injectable()
export class QuotaRepository {
  constructor(private readonly http: BackendHttpClient) {}

  findCurrent(accessToken: string): Promise<AiQuota> {
    return this.http.get(BACKEND_ROUTES.aiQuota, accessToken);
  }

  addUsage(accessToken: string, usage: AiUsageRecord): Promise<AiQuota> {
    return this.http.post(BACKEND_ROUTES.aiQuotaUsage, accessToken, usage);
  }
}
