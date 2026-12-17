import { CognitoJwtVerifier } from 'aws-jwt-verify';
import type { AppConfigService } from '../config/app-config.type';
import { createCognitoVerifier } from './cognito-verifier.provider';

describe('createCognitoVerifier', () => {
  afterEach(() => jest.restoreAllMocks());

  it('accepts Cognito ID tokens from the configured app clients', () => {
    const createSpy = jest.spyOn(CognitoJwtVerifier, 'create');
    const config = {
      get: (key: string) =>
        key === 'COGNITO_USER_POOL_ID'
          ? 'us-east-2_123456789'
          : ['cognito-client-id'],
    } as unknown as AppConfigService;

    createCognitoVerifier(config);

    expect(createSpy).toHaveBeenCalledWith({
      userPoolId: 'us-east-2_123456789',
      clientId: ['cognito-client-id'],
      tokenUse: 'id',
    });
  });
});
