import {
  type INestApplication,
  RequestMethod,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { validationExceptionFactory } from './common/errors/validation-exception.factory';

export const API_PREFIX = 'v1';

/** Shared by the HTTP server (main.ts) and the Lambda handler. No CORS: browsers never call this API. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX, {
    exclude: [{ path: 'mcp', method: RequestMethod.ALL }],
  });
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({
      exceptionFactory: validationExceptionFactory,
    }),
  );
}
