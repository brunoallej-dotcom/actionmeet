import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';

import { Controller, Get, HttpCode, Module, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { Response } from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const securityHeaders = {
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'cross-origin-resource-policy': 'same-origin',
};

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const failureMessage = 'Internal test failure';

@Controller('test')
class TestController {
  @Get()
  read(): { ok: true } {
    return { ok: true };
  }

  @Post()
  @HttpCode(200)
  write(): { ok: true } {
    return { ok: true };
  }

  @Get('failure')
  fail(): never {
    throw new Error(failureMessage);
  }
}

async function createTestApp(
  limit: string,
  logLevel: 'fatal' | 'warn' = 'fatal',
): Promise<NestExpressApplication> {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('HOST', '127.0.0.1');
  vi.stubEnv('PORT', '3000');
  vi.stubEnv('LOG_LEVEL', logLevel);
  vi.stubEnv('THROTTLE_TTL_MS', '60000');
  vi.stubEnv('THROTTLE_LIMIT', limit);
  vi.resetModules();

  const { AppModule } = await import('../src/app.module.js');
  const { createApp } = await import('../src/app.factory.js');

  @Module({ imports: [AppModule], controllers: [TestController] })
  class TestModule {}

  const app = await createApp(TestModule);
  await app.init();
  return app;
}

function expectSecurityHeaders(response: Response): void {
  expect(response.headers).toMatchObject(securityHeaders);
  expect(response.headers).not.toHaveProperty('x-powered-by');
}

function expectProblem(response: Response, status: number, instance: string): void {
  const requestId: unknown = response.headers['x-request-id'];
  expect(requestId).toMatch(uuidV4);
  expectSecurityHeaders(response);
  expect(response.headers['content-type']).toMatch(/^application\/problem\+json(?:;|$)/);
  expect(response.status).toBe(status);
  expect(response.body).toEqual({
    type: 'about:blank',
    title: STATUS_CODES[status],
    status,
    instance,
    requestId,
  });
}

describe('HTTP platform', () => {
  let app: NestExpressApplication | undefined;
  let client: ReturnType<typeof request>;

  beforeAll(async () => {
    app = await createTestApp('100');
    client = request(app.getHttpServer());
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('sets the security baseline and a request ID and leaves CORS disabled', async () => {
    const response = await client.get('/test').set('Origin', 'https://evil.example').expect(200);

    expectSecurityHeaders(response);
    expect(response.headers).not.toHaveProperty('access-control-allow-origin');
    expect(response.headers['x-request-id']).toMatch(uuidV4);
  });

  it('echoes a valid request ID', async () => {
    const response = await client.get('/test').set('X-Request-Id', 'caller_123-456').expect(200);

    expect(response.headers['x-request-id']).toBe('caller_123-456');
  });

  it.each(['a b', 'a'.repeat(65)])('replaces an invalid request ID (%s)', async (invalidId) => {
    const response = await client.get('/test').set('X-Request-Id', invalidId).expect(200);

    expect(response.headers['x-request-id']).toMatch(uuidV4);
  });

  it('returns a 404 problem without the query string', async () => {
    const response = await client.get('/nao-existe?private=value');

    expectProblem(response, 404, '/nao-existe');
  });

  it('returns a generic 500 problem for an unexpected error', async () => {
    const response = await client.get('/test/failure');

    expectProblem(response, 500, '/test/failure');
    expect(response.text).not.toContain(failureMessage);
  });

  it('returns a 413 problem for oversized JSON', async () => {
    const response = await client.post('/test').send({ payload: 'a'.repeat(200 * 1024) });

    expectProblem(response, 413, '/test');
  });

  it('returns a 413 problem for oversized form input', async () => {
    const response = await client
      .post('/test')
      .type('form')
      .send('payload=' + 'a'.repeat(200 * 1024));

    expectProblem(response, 413, '/test');
  });

  it('returns a generic 400 problem for malformed JSON', async () => {
    const response = await client.post('/test').type('json').send('{"malformed":"private",}');

    expectProblem(response, 400, '/test');
    expect(response.text).not.toContain('private');
  });
});

describe('HTTP rate limiting', () => {
  let app: NestExpressApplication | undefined;

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('throttles the third request from one IP and returns Retry-After in seconds', async () => {
    app = await createTestApp('2', 'warn');
    const client = request(app.getHttpServer());

    await client.get('/test').expect(200);
    await client.get('/test').set('X-Forwarded-For', '192.0.2.1').expect(200);
    const requestId = randomUUID();
    const output = vi.spyOn(process.stdout, 'write');

    try {
      const response = await client
        .get('/test')
        .set('X-Forwarded-For', '192.0.2.2')
        .set('X-Request-Id', requestId);

      expectProblem(response, 429, '/test');
      expect(response.headers['retry-after']).toMatch(/^\d+$/);
      expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
      expect(response.headers['x-request-id']).toBe(requestId);

      const logLine = output.mock.calls
        .map(([chunk]) => chunk)
        .find((chunk): chunk is string => typeof chunk === 'string' && chunk.includes(requestId));
      expect(logLine).toBeDefined();
      const entry: unknown = JSON.parse(logLine ?? '');
      expect(entry).toMatchObject({
        level: 'warn',
        context: 'ProblemDetailsFilter',
        message: { requestId, status: 429 },
      });
    } finally {
      output.mockRestore();
    }
  });
});
