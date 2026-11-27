import { Global, Module } from '@nestjs/common';
import { BackendHttpClient } from './backend-http.client';

@Global()
@Module({
  providers: [BackendHttpClient],
  exports: [BackendHttpClient],
})
export class BackendClientModule {}
