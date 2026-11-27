import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ASSISTANT_MESSAGES } from '../constants/assistant-messages';
import { BackendRequestError } from '../errors/backend-request.error';
import { getErrorMessage, isTimeoutError } from '../utils/error.utils';

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string | string[];
}

/** Maps every error to a consistent JSON shape without leaking internals. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (response.headersSent) {
      return;
    }

    const body = this.toErrorBody(exception);

    if (body.statusCode >= 500) {
      this.logger.error(
        getErrorMessage(exception),
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(body.statusCode).json(body);
  }

  private toErrorBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      return this.fromHttpException(exception);
    }

    if (exception instanceof BackendRequestError) {
      return this.fromBackendError(exception);
    }

    if (isTimeoutError(exception)) {
      return {
        statusCode: HttpStatus.GATEWAY_TIMEOUT,
        code: 'UPSTREAM_TIMEOUT',
        message: ASSISTANT_MESSAGES.SERVICE_UNAVAILABLE,
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: ASSISTANT_MESSAGES.UNEXPECTED_ERROR,
    };
  }

  private fromHttpException(exception: HttpException): ErrorBody {
    const statusCode = exception.getStatus();
    const payload = exception.getResponse();

    if (typeof payload === 'string') {
      return { statusCode, code: HttpStatus[statusCode], message: payload };
    }

    const { code, message } = payload as Partial<ErrorBody>;
    return {
      statusCode,
      code: code ?? HttpStatus[statusCode],
      message: message ?? exception.message,
    };
  }

  private fromBackendError(exception: BackendRequestError): ErrorBody {
    const passthroughStatuses = [
      HttpStatus.UNAUTHORIZED,
      HttpStatus.FORBIDDEN,
      HttpStatus.NOT_FOUND,
    ];

    if (passthroughStatuses.includes(exception.status)) {
      return {
        statusCode: exception.status,
        code: HttpStatus[exception.status],
        message: exception.message,
      };
    }

    return {
      statusCode: HttpStatus.BAD_GATEWAY,
      code: 'BACKEND_UNAVAILABLE',
      message: ASSISTANT_MESSAGES.SERVICE_UNAVAILABLE,
    };
  }
}
