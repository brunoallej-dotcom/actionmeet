import { randomUUID } from 'node:crypto';

import type { NextFunction, Response } from 'express';

export const REQUEST_ID_HEADER = 'X-Request-Id';
const requestIdPattern = /^[A-Za-z0-9_-]{1,64}$/;

export type RequestIdResponse = Response<unknown, { requestId?: string }>;

export function requestIdMiddleware(
  request: { get(name: typeof REQUEST_ID_HEADER): string | undefined },
  response: Pick<RequestIdResponse, 'locals' | 'setHeader'>,
  next: NextFunction,
): void {
  const suppliedId = request.get(REQUEST_ID_HEADER);
  const requestId = suppliedId && requestIdPattern.test(suppliedId) ? suppliedId : randomUUID();
  response.locals.requestId = requestId;
  response.setHeader(REQUEST_ID_HEADER, requestId);
  next();
}
