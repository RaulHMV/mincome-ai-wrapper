import configureServerlessExpress from '@codegenie/serverless-express';
import { ConsoleLogger, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Context } from 'aws-lambda';
import type { RequestListener } from 'node:http';
import { configureApp } from './app.setup';
import { loadOpenAiKey } from './config/openai-secret';

/**
 * Lambda entry point (handler `lambda.handler`). mincome-backend invokes it
 * directly (`lambda:InvokeFunction`, no API Gateway) with an API Gateway HTTP
 * API v2.0 event, which serverless-express routes to the Nest app.
 *
 * The app is built once per instance, on cold start, and reused by later
 * invocations together with the Cognito JWKS cache.
 */
let app: Promise<INestApplication> | undefined;
let httpHandler: ReturnType<typeof configureServerlessExpress> | undefined;

interface HttpApiV2Event {
  version: '2.0';
  rawPath: string;
  requestContext: { http: { method: string } };
}

export function isHttpApiV2Event(event: unknown): event is HttpApiV2Event {
  if (typeof event !== 'object' || event === null) {
    return false;
  }
  const candidate = event as Partial<HttpApiV2Event>;
  return (
    candidate.version === '2.0' &&
    typeof candidate.rawPath === 'string' &&
    typeof candidate.requestContext?.http?.method === 'string'
  );
}

async function createApp(): Promise<INestApplication> {
  await loadOpenAiKey();
  // Imported afterwards: ConfigModule.forRoot validates the env on import.
  const { AppModule } = await import('./app.module.js');
  const nestApp = await NestFactory.create(AppModule, {
    // One JSON line per log, filterable in CloudWatch Logs Insights.
    logger: new ConsoleLogger({ json: true }),
  });
  configureApp(nestApp);
  await nestApp.init();
  return nestApp;
}

function getApp(): Promise<INestApplication> {
  app ??= createApp().catch((error: unknown) => {
    // Let the next invocation try again.
    app = undefined;
    throw error;
  });
  return app;
}

export async function handler(
  event: unknown,
  context: Context,
): Promise<unknown> {
  if (!isHttpApiV2Event(event)) {
    throw new Error('Unsupported Lambda event');
  }
  const nestApp = await getApp();
  const handle = (httpHandler ??= configureServerlessExpress({
    app: nestApp.getHttpAdapter().getInstance() as RequestListener,
  }));
  return handle(event, context, () => undefined);
}

/** Closes this instance's app; used by the bundle smoke test. */
export async function closeApp(): Promise<void> {
  const current = app;
  app = undefined;
  httpHandler = undefined;
  if (current) {
    await (await current).close();
  }
}
