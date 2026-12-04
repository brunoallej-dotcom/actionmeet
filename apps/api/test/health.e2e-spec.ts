import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

describe('health', () => {
  let app: NestExpressApplication;
  beforeAll(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('HOST', '127.0.0.1');
    vi.stubEnv('PORT', '3000');
    vi.stubEnv('LOG_LEVEL', 'fatal');
    vi.stubEnv('THROTTLE_TTL_MS', '60000');
    vi.stubEnv('THROTTLE_LIMIT', '100');
    vi.resetModules();
    const { createApp } = await import('../src/app.factory.js');
    app = await createApp();
    await app.init();
  });
  afterAll(async () => {
    try {
      await app.close();
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it('returns the exact health body and security headers', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect('Content-Type', /application\/json/);
    expect(Object.keys(response.body as object).sort()).toEqual(['status', 'timestamp']);
    expect(response.body).toMatchObject({ status: 'ok' });
    const timestamp: string = (response.body as { timestamp: string }).timestamp;
    expect(new Date(timestamp).toISOString()).toBe(timestamp);
    expect(response.headers).toMatchObject({
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
      'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
      'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
      'cross-origin-resource-policy': 'same-origin',
    });
    expect(response.headers['x-request-id']).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
  });
  it('ignores malformed JSON in GET requests', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('Content-Type', 'application/json')
      .send('{"malformed":')
      .expect(200);
    expect(Object.keys(response.body as object).sort()).toEqual(['status', 'timestamp']);
    expect(response.body).toMatchObject({ status: 'ok' });
    const timestamp = (response.body as { timestamp: string }).timestamp;
    expect(new Date(timestamp).toISOString()).toBe(timestamp);
  });
  it('ignores oversized JSON in GET requests', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ payload: 'a'.repeat(200 * 1024) }))
      .expect(200);
    expect(Object.keys(response.body as object).sort()).toEqual(['status', 'timestamp']);
    expect(response.body).toMatchObject({ status: 'ok' });
    const timestamp = (response.body as { timestamp: string }).timestamp;
    expect(new Date(timestamp).toISOString()).toBe(timestamp);
  });
  it('ignores malformed JSON in HEAD requests', async () => {
    const body = '{"malformed":';
    // Superagent does not frame a HEAD request body automatically.
    await request(app.getHttpServer())
      .head('/health')
      .set('Content-Type', 'application/json')
      .set('Content-Length', String(Buffer.byteLength(body)))
      .send(body)
      .expect(200);
  });
  it('supports HEAD without a body', async () => {
    const response = await request(app.getHttpServer()).head('/health').expect(200);
    expect(response.text).toBeUndefined();
  });
  it('rejects POST as a problem', async () => {
    await request(app.getHttpServer())
      .post('/health')
      .expect(404)
      .expect('Content-Type', /application\/problem\+json/);
  });
});
