import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { UnauthenticatedError } from '../../common/errors/api-error';
import type { AppConfigService } from '../../config/app-config.type';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

export const INTERNAL_API_KEY_HEADER = 'x-internal-api-key';

export type CallerAuthMode =
  'api-key' | 'lambda-iam' | 'development' | 'closed';

export interface CallerGuardSettings {
  internalApiKey?: string;
  lambdaFunctionName?: string;
  nodeEnv: string;
}

/**
 * How the caller (mincome-backend) is authorized:
 * - `INTERNAL_API_KEY` set: every request must carry it in `x-internal-api-key`.
 * - In Lambda without a key: `lambda:InvokeFunction` (IAM) already authorized it.
 * - Outside Lambda without a key: rejected (fail closed), except in development.
 */
export function resolveCallerAuthMode({
  internalApiKey,
  lambdaFunctionName,
  nodeEnv,
}: CallerGuardSettings): CallerAuthMode {
  if (internalApiKey) {
    return 'api-key';
  }
  if (lambdaFunctionName) {
    return 'lambda-iam';
  }
  return nodeEnv === 'development' ? 'development' : 'closed';
}

/** Compares digests so neither the content nor the length leaks through timing. */
export function safeEqual(received: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(received), digest(expected));
}

/** Global guard: only the backend may call this service. `@Public()` routes skip it. */
@Injectable()
export class CallerGuard implements CanActivate {
  private readonly logger = new Logger(CallerGuard.name);
  private readonly mode: CallerAuthMode;
  private readonly internalApiKey?: string;

  constructor(
    private readonly reflector: Reflector,
    @Inject(ConfigService) config: AppConfigService,
  ) {
    this.internalApiKey = config.get('INTERNAL_API_KEY', { infer: true });
    this.mode = resolveCallerAuthMode({
      internalApiKey: this.internalApiKey,
      lambdaFunctionName: config.get('AWS_LAMBDA_FUNCTION_NAME', {
        infer: true,
      }),
      nodeEnv: config.get('NODE_ENV', { infer: true }),
    });

    if (this.mode === 'closed') {
      this.logger.warn(
        'INTERNAL_API_KEY is not set: every protected route will answer 401',
      );
    }
  }

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    switch (this.mode) {
      case 'lambda-iam':
      case 'development':
        return true;
      case 'closed':
        throw new UnauthenticatedError('Caller not authorized.');
      case 'api-key': {
        const request = context.switchToHttp().getRequest<Request>();
        const received = request.headers[INTERNAL_API_KEY_HEADER];

        if (
          typeof received !== 'string' ||
          !safeEqual(received, this.internalApiKey as string)
        ) {
          throw new UnauthenticatedError('Caller not authorized.');
        }
        return true;
      }
    }
  }
}
