import { HttpException, HttpStatus } from '@nestjs/common';

// Same envelope as mincome-backend (`{ error: { code, message, fields } }`),
// so the backend can read our errors with its own types.

export type ApiErrorCode =
  | 'unauthenticated'
  | 'not_found'
  | 'validation_error'
  | 'upstream_error'
  | 'timeout'
  | 'internal_error';

export type FieldErrors = Record<string, string>;

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    fields: FieldErrors | null;
  };
}

export class ApiError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ApiErrorCode,
    message: string,
    fields: FieldErrors | null = null,
  ) {
    super({ error: { code, message, fields } } satisfies ApiErrorBody, status);
  }
}

export class UnauthenticatedError extends ApiError {
  constructor(
    message = 'Tu sesión no es válida o ya expiró. Inicia sesión de nuevo.',
  ) {
    super(HttpStatus.UNAUTHORIZED, 'unauthenticated', message);
  }
}

export class ValidationError extends ApiError {
  constructor(
    fields: FieldErrors | null,
    message = 'Revisa los campos marcados.',
  ) {
    super(HttpStatus.UNPROCESSABLE_ENTITY, 'validation_error', message, fields);
  }
}

/** OpenAI or mincome-backend failed. */
export class UpstreamError extends ApiError {
  constructor(
    message = 'El asistente no está disponible en este momento. Intenta de nuevo en unos minutos.',
  ) {
    super(HttpStatus.BAD_GATEWAY, 'upstream_error', message);
  }
}

export class TimeoutError extends ApiError {
  constructor(
    message = 'El asistente tardó demasiado en responder. Intenta de nuevo.',
  ) {
    super(HttpStatus.GATEWAY_TIMEOUT, 'timeout', message);
  }
}
