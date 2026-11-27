import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { getErrorMessage } from '../utils/error.utils';
import type { ApiErrorBody, ApiErrorCode } from './api-error';

const ERRORS_BY_STATUS: Partial<Record<number, [ApiErrorCode, string]>> = {
  [HttpStatus.BAD_REQUEST]: ['validation_error', 'La petición no es válida.'],
  [HttpStatus.UNAUTHORIZED]: [
    'unauthenticated',
    'Tu sesión no es válida o ya expiró. Inicia sesión de nuevo.',
  ],
  [HttpStatus.NOT_FOUND]: ['not_found', 'No encontramos lo que buscas.'],
  [HttpStatus.METHOD_NOT_ALLOWED]: [
    'not_found',
    'No encontramos lo que buscas.',
  ],
  [HttpStatus.PAYLOAD_TOO_LARGE]: [
    'validation_error',
    'La petición es demasiado grande.',
  ],
  [HttpStatus.UNPROCESSABLE_ENTITY]: [
    'validation_error',
    'Revisa los campos marcados.',
  ],
};

const INTERNAL_ERROR: [ApiErrorCode, string] = [
  'internal_error',
  'Ocurrió un error inesperado.',
];

function isApiErrorBody(body: unknown): body is ApiErrorBody {
  const error = (body as Partial<ApiErrorBody> | null)?.error;
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof error.code === 'string'
  );
}

function bodyOf([code, message]: [ApiErrorCode, string]): ApiErrorBody {
  return { error: { code, message, fields: null } };
}

/** Every error leaves with the backend's envelope and without internals. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (response.headersSent) {
      return;
    }

    const [status, body] = this.toResponse(exception);
    response.status(status).json(body);
  }

  private toResponse(exception: unknown): [number, ApiErrorBody] {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();

      if (isApiErrorBody(body)) {
        return [status, body];
      }

      if (status >= 500) {
        this.logger.error(exception.message, exception.stack);
      }

      return [
        status,
        bodyOf(
          ERRORS_BY_STATUS[status] ??
            (status >= 500
              ? INTERNAL_ERROR
              : ['validation_error', 'La petición no es válida.']),
        ),
      ];
    }

    this.logger.error(
      getErrorMessage(exception),
      exception instanceof Error ? exception.stack : undefined,
    );
    return [HttpStatus.INTERNAL_SERVER_ERROR, bodyOf(INTERNAL_ERROR)];
  }
}
