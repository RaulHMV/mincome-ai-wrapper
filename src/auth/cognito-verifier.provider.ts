import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import type { AppConfigService } from '../config/app-config.type';

export const COGNITO_VERIFIER = Symbol('COGNITO_VERIFIER');

export function createCognitoVerifier(config: AppConfigService) {
  return CognitoJwtVerifier.create({
    userPoolId: config.get('COGNITO_USER_POOL_ID', { infer: true }),
    clientId: config.get('COGNITO_CLIENT_IDS', { infer: true }),
    // Either token, like mincome-backend, which forwards the one it received.
    tokenUse: null,
  });
}

export type CognitoVerifier = ReturnType<typeof createCognitoVerifier>;

/** Singleton: the verifier caches the user pool JWKS across requests (and warm Lambda invocations). */
export const cognitoVerifierProvider: Provider = {
  provide: COGNITO_VERIFIER,
  inject: [ConfigService],
  useFactory: createCognitoVerifier,
};
