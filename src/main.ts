import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import type { AppConfigService } from './config/app-config.type';

/** Local / container entry point. In AWS the entry point is lambda.ts. */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  app.enableShutdownHooks();

  const port = app.get<AppConfigService>(ConfigService).get('PORT', {
    infer: true,
  });
  await app.listen(port);
  Logger.log(`mincome-ai-wrapper listening on port ${port}`, 'Bootstrap');
}

void bootstrap();
