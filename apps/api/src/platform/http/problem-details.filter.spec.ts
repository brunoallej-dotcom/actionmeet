import { Logger, NotFoundException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ProblemDetailsFilter } from './problem-details.filter.js';

const requestId = 'request-123';

function catchException(
  exception: unknown,
  previousHeaders: Record<string, string> = {},
  headersSent = false,
) {
  const headers = new Headers(previousHeaders);
  const response = {
    headersSent,
    locals: { requestId },
    setHeader: vi.fn((name: string, value: string) => {
      headers.set(name, value);
    }),
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  const host: ArgumentsHost = {
    switchToHttp: () => ({
      getRequest: vi.fn().mockReturnValue({ path: '/resource' }),
      getResponse: vi.fn().mockReturnValue(response),
      getNext: vi.fn(),
    }),
    getArgs: vi.fn(),
    getArgByIndex: vi.fn(),
    switchToRpc: vi.fn(),
    switchToWs: vi.fn(),
    getType: vi.fn(),
  };

  new ProblemDetailsFilter().catch(exception, host);

  return { response, headers };
}

function mockErrorLog() {
  return vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
}

describe('ProblemDetailsFilter', () => {
  let errorLog: ReturnType<typeof mockErrorLog>;
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    errorLog = mockErrorLog();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    { exception: new NotFoundException('Private route message'), status: 404, title: 'Not Found' },
    {
      exception: { statusCode: 413, expose: true, message: 'Parser detail' },
      status: 413,
      title: 'Payload Too Large',
    },
    { exception: { status: 400, expose: true }, status: 400, title: 'Bad Request' },
    { exception: new Error('Internal message'), status: 500, title: 'Internal Server Error' },
    { exception: 'Thrown message', status: 500, title: 'Internal Server Error' },
    { exception: { status: 404, expose: false }, status: 500, title: 'Internal Server Error' },
  ])(
    'returns only the public problem fields for $status $title',
    ({ exception, status, title }) => {
      const { response } = catchException(exception);

      expect(response.status).toHaveBeenCalledWith(status);
      expect(response.type).toHaveBeenCalledWith('application/problem+json');
      expect(response.json).toHaveBeenCalledWith({
        type: 'about:blank',
        title,
        status,
        instance: '/resource',
        requestId,
      });
    },
  );

  it('preserves the Retry-After header set by the throttler', () => {
    const { response, headers } = catchException(new ThrottlerException(), { 'Retry-After': '60' });

    expect(response.status).toHaveBeenCalledWith(429);
    expect(response.type).toHaveBeenCalledWith('application/problem+json');
    expect(response.json).toHaveBeenCalledWith({
      type: 'about:blank',
      title: 'Too Many Requests',
      status: 429,
      instance: '/resource',
      requestId,
    });
    expect(headers.get('Retry-After')).toBe('60');
  });

  it('logs the error with its request ID without rewriting sent headers or body', () => {
    const error = new Error('Internal message');
    const { response } = catchException(error, {}, true);

    expect(response.setHeader).not.toHaveBeenCalled();
    expect(response.status).not.toHaveBeenCalled();
    expect(response.type).not.toHaveBeenCalled();
    expect(response.json).not.toHaveBeenCalled();
    const stack = error.stack?.split('\n').slice(1).join('\n');
    expect(stack).toContain('    at ');
    expect(errorLog).toHaveBeenCalledExactlyOnceWith({
      requestId,
      status: 500,
      errorName: 'Error',
      stack,
    });
  });
});
