import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import {
  PremiumRequiredException,
  QuotaExceededException,
} from '../common/errors/assistant.exceptions';
import { QuotaRepository } from './quota.repository';
import type { AiQuota, AiUsageRecord, QuotaEvaluation } from './quota.types';
import { evaluateQuota } from './quota.utils';

export type QuotaOverview = AiQuota & QuotaEvaluation;

@Injectable()
export class QuotaService {
  constructor(private readonly quotaRepository: QuotaRepository) {}

  async getOverview(user: AuthenticatedUser): Promise<QuotaOverview> {
    const quota = await this.quotaRepository.findCurrent(user.accessToken);
    return { ...quota, ...evaluateQuota(quota) };
  }

  /** Throws when the user cannot send another message this month (CU-58, CU-64). */
  async assertCanUseAssistant(user: AuthenticatedUser): Promise<void> {
    const quota = await this.quotaRepository.findCurrent(user.accessToken);
    const evaluation = evaluateQuota(quota);

    if (evaluation.denialReason === 'ASSISTANT_NOT_INCLUDED') {
      throw new PremiumRequiredException();
    }

    if (!evaluation.isAllowed) {
      throw new QuotaExceededException();
    }
  }

  /** Records consumed tokens and one query (CU-62). */
  async recordUsage(
    user: AuthenticatedUser,
    usage: AiUsageRecord,
  ): Promise<void> {
    await this.quotaRepository.addUsage(user.accessToken, usage);
  }
}
