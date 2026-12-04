import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';

import { Catch, HttpException, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Request } from 'express';

import { REQUEST_ID_HEADER } from './request-id.middleware.js';
import type { RequestIdResponse } from './request-id.middleware.js';

function isClientErrorStatus(status: unknown): status is number {
  return typeof status === 'number' && Number.isInteger(status) && status >= 400 && status < 500;
}

function getErrorStatus(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  if (
    typeof exception === 'object' &&
    exception !== null &&
    'expose' in exception &&
    exception.expose === true
  ) {
    if ('status' in exception && isClientErrorStatus(exception.status)) return exception.status;
    if ('statusCode' in exception && isClientErrorStatus(exception.statusCode))
      return exception.statusCode;
  }
  return 500;
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<RequestIdResponse>();
    const requestId = response.locals.requestId ?? randomUUID();
    const status = getErrorStatus(exception);

    if (status >= 500) {
      const errorName = exception instanceof Error ? exception.name : typeof exception;
      // Keep stack frames and omit the error message, which may contain request data.
      const stack =
        exception instanceof Error
          ? exception.stack
              ?.split('\n')
              .filter((line) => line.startsWith('    at '))
              .join('\n')
          : undefined;
      this.logger.error({ requestId, status, errorName, stack });
    } else {
      this.logger.warn({ requestId, status });
    }

    if (response.headersSent) return;

    response.setHeader(REQUEST_ID_HEADER, requestId);
    response
      .status(status)
      .type('application/problem+json')
      .json({
        type: 'about:blank',
        title: STATUS_CODES[status] ?? 'Unknown Error',
        status,
        instance: request.path,
        requestId,
      });
  }
}
