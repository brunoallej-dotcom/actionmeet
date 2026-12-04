import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';

async function createFor(environment: string): Promise<NestExpressApplication> {
  vi.stubEnv('NODE_ENV', environment);
  vi.stubEnv('HOST', '127.0.0.1');
  vi.stubEnv('PORT', '3000');
  vi.stubEnv('LOG_LEVEL', 'fatal');
  vi.stubEnv('THROTTLE_TTL_MS', '60000');
  vi.stubEnv('THROTTLE_LIMIT', '100');
  vi.resetModules();
  const { createApp } = await import('../src/app.factory.js');
  const app = await createApp();
  await app.init();
  return app;
}
describe('Swagger availability', () => {
  afterAll(() => vi.unstubAllEnvs());
  it('exposes UI and JSON in development', async () => {
    const app = await createFor('development');
    try {
      const json = await request(app.getHttpServer()).get('/docs-json').expect(200);
      expect(json.body).toHaveProperty(['paths', '/health', 'get']);
      const ui = await request(app.getHttpServer())
        .get('/docs')
        .expect(200)
        .expect('Content-Type', /text\/html/);
      expect(ui.headers['content-security-policy']).toContain("'unsafe-inline'");
      await request(app.getHttpServer())
        .get('/docsx')
        .expect(404)
        .expect('Content-Type', /application\/problem\+json/)
        .expect('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    } finally {
      await app.close();
    }
  });
  it.each(['production', 'test'])('does not expose docs in %s', async (environment) => {
    const app = await createFor(environment);
    try {
      for (const path of ['/docs', '/docs-json'])
        await request(app.getHttpServer())
          .get(path)
          .expect(404)
          .expect('Content-Type', /application\/problem\+json/);
    } finally {
      await app.close();
    }
  });
});
