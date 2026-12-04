import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  cognitoVerifierProvider,
  COGNITO_VERIFIER,
} from './cognito-verifier.provider';
import { CallerGuard } from './guards/caller.guard';
import { UserTokenGuard } from './guards/user-token.guard';

@Global()
@Module({
  providers: [
    cognitoVerifierProvider,
    UserTokenGuard,
    { provide: APP_GUARD, useClass: CallerGuard },
  ],
  exports: [COGNITO_VERIFIER, UserTokenGuard],
})
export class AuthModule {}
