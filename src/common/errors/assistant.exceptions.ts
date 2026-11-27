import { HttpException, HttpStatus } from '@nestjs/common';
import { ASSISTANT_MESSAGES } from '../constants/assistant-messages';

export class QuotaExceededException extends HttpException {
  constructor() {
    super(
      { code: 'QUOTA_EXHAUSTED', message: ASSISTANT_MESSAGES.QUOTA_EXHAUSTED },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

export class PremiumRequiredException extends HttpException {
  constructor() {
    super(
      {
        code: 'PREMIUM_REQUIRED',
        message: ASSISTANT_MESSAGES.PREMIUM_REQUIRED,
      },
      HttpStatus.FORBIDDEN,
    );
  }
}
