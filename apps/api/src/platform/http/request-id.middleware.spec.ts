import { describe, expect, it, vi } from 'vitest';

import { requestIdMiddleware } from './request-id.middleware.js';

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function runMiddleware(requestId: string | undefined) {
  const request = { get: vi.fn<(name: string) => string | undefined>().mockReturnValue(requestId) };
  const locals: { requestId?: string } = {};
  const response = { locals, setHeader: vi.fn() };
  const next = vi.fn();

  requestIdMiddleware(request, response, next);

  expect(request.get).toHaveBeenCalledWith('X-Request-Id');
  expect(response.setHeader).toHaveBeenCalledWith('X-Request-Id', response.locals.requestId);
  expect(next).toHaveBeenCalledOnce();
  return response.locals.requestId;
}

describe('requestIdMiddleware', () => {
  it('keeps a valid request ID', () => {
    expect(runMiddleware('caller_123-456')).toBe('caller_123-456');
  });

  it.each([
    { label: 'CRLF', value: 'caller\r\n' },
    { label: 'a space', value: 'caller 123' },
    { label: '65 characters', value: 'a'.repeat(65) },
    { label: 'a missing ID', value: undefined },
  ])('generates a UUID for $label', ({ value }) => {
    expect(runMiddleware(value)).toMatch(uuidV4);
  });
});
