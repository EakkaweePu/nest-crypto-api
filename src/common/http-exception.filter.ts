import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

export class DecryptFailedException extends BadRequestException {}

// Turns every error into the same response shape as a successful call.
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const status =
      exception instanceof HttpException ? exception.getStatus() : 500;

    let errorCode = 'VALIDATION_ERROR'; // any other 4xx: bad input or bad JSON
    if (exception instanceof DecryptFailedException) {
      errorCode = 'DECRYPT_FAILED';
    } else if (status === 404) {
      errorCode = 'NOT_FOUND';
    } else if (status >= 500) {
      errorCode = 'INTERNAL_ERROR';
      this.logger.error(exception); // logged on the server, never sent to the client
    }

    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({ successful: false, error_code: errorCode, data: null });
  }
}
