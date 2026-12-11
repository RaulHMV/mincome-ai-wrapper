import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import { UnauthenticatedError } from '../../common/errors/api-error';
import { extractBearerToken } from '../bearer-token.utils';
import {
  COGNITO_VERIFIER,
  type CognitoVerifier,
} from '../cognito-verifier.provider';
import type { AuthenticatedRequest } from '../types/authenticated-user.type';

/** Header where the backend forwards the end user's `Bearer <access token>`. */
export const USER_AUTHORIZATION_HEADER = 'x-user-authorization';

/**
 * Verifies the forwarded Cognito access token. Identity never comes from the
 * body: the token is the only proof of who the user is, and the tools use it
 * to call mincome-backend on the user's behalf.
 */
@Injectable()
export class UserTokenGuard implements CanActivate {
  constructor(
    @Inject(COGNITO_VERIFIER) private readonly verifier: CognitoVerifier,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers[USER_AUTHORIZATION_HEADER];
    const accessToken = extractBearerToken(
      typeof header === 'string' ? header : undefined,
    );

    if (!accessToken) {
      throw new UnauthenticatedError();
    }

    try {
      const payload = await this.verifier.verify(accessToken);
      request.user = {
        sub: payload.sub,
        username: payload.username,
        accessToken,
      };
      return true;
    } catch {
      throw new UnauthenticatedError();
    }
  }
}
