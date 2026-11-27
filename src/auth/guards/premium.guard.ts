import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PremiumRequiredException } from '../../common/errors/assistant.exceptions';
import type { AppConfigService } from '../../config/app-config.type';
import type { AuthenticatedRequest } from '../types/authenticated-user.type';

/**
 * Fast check against the Cognito `premium` group carried in the JWT.
 * The database plan (`usuarios.plan_id`) remains the source of truth and is
 * re-checked by QuotaService before calling the model.
 */
@Injectable()
export class PremiumGuard implements CanActivate {
  private readonly premiumGroup: string;

  constructor(@Inject(ConfigService) config: AppConfigService) {
    this.premiumGroup = config.get('COGNITO_PREMIUM_GROUP', { infer: true });
  }

  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!user?.groups.includes(this.premiumGroup)) {
      throw new PremiumRequiredException();
    }

    return true;
  }
}
