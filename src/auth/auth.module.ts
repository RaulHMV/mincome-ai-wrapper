import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { cognitoVerifierProvider } from './cognito-verifier.provider';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Module({
  providers: [
    cognitoVerifierProvider,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AuthModule {}
