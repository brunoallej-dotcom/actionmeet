import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { parse } from 'yaml';

interface Schema {
  required: string[];
  properties: { status: { enum: string[] }; timestamp: { format: string } };
}
interface Operation {
  operationId: string;
  responses: Record<string, unknown>;
}
interface Document {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: { HealthResponse: Schema } };
}
const methods = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace']);
function operations(document: Document): Map<string, Operation> {
  return new Map(
    Object.entries(document.paths).flatMap(([path, entries]) =>
      Object.entries(entries)
        .filter(([method]) => methods.has(method))
        .map(([method, operation]) => [`${method.toUpperCase()} ${path}`, operation] as const),
    ),
  );
}
describe('OpenAPI contract', () => {
  let app: NestExpressApplication;
  let generated: Document;
  const contract = parse(
    readFileSync(
      fileURLToPath(new URL('../../../contracts/openapi.v1.yaml', import.meta.url)),
      'utf8',
    ),
  ) as Document;
  beforeAll(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('HOST', '127.0.0.1');
    vi.stubEnv('PORT', '3000');
    vi.stubEnv('LOG_LEVEL', 'fatal');
    vi.stubEnv('THROTTLE_TTL_MS', '60000');
    vi.stubEnv('THROTTLE_LIMIT', '100');
    vi.resetModules();
    const { createApp } = await import('../src/app.factory.js');
    const { createOpenApiDocument } = await import('../src/platform/openapi/swagger.js');
    app = await createApp();
    await app.init();
    generated = createOpenApiDocument(app) as unknown as Document;
  });
  afterAll(async () => {
    try {
      await app.close();
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it('matches operations, response statuses and operation IDs', () => {
    const expected = operations(contract);
    const actual = operations(generated);
    expect([...actual.keys()].sort()).toEqual([...expected.keys()].sort());
    for (const [key, operation] of expected) {
      const candidate = actual.get(key);
      expect(candidate).toBeDefined();
      expect(candidate?.operationId).toBe(operation.operationId);
      expect(Object.keys(candidate?.responses ?? {}).sort()).toEqual(
        Object.keys(operation.responses).sort(),
      );
    }
  });
  it('matches the health response schema', () => {
    expect(operations(generated).get('GET /health')?.responses['200']).toMatchObject({
      content: { 'application/json': { schema: { $ref: '#/components/schemas/HealthResponse' } } },
    });
    const expected = contract.components.schemas.HealthResponse;
    const actual = generated.components.schemas.HealthResponse;
    expect(actual.required.toSorted()).toEqual(expected.required.toSorted());
    expect(Object.keys(actual.properties).sort()).toEqual(Object.keys(expected.properties).sort());
    expect(actual.properties.status.enum).toEqual(expected.properties.status.enum);
    expect(actual.properties.timestamp.format).toBe(expected.properties.timestamp.format);
  });
  it('returns a body satisfying the contract', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(200);
    const schema = contract.components.schemas.HealthResponse;
    const body = response.body as { status: string; timestamp: string };
    expect(Object.keys(body).sort()).toEqual(Object.keys(schema.properties).sort());
    expect(schema.properties.status.enum).toContain(body.status);
    expect(schema.properties.timestamp.format).toBe('date-time');
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
  });
});
