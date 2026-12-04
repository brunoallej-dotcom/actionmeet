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
interface HeaderSchema {
  type?: string;
  pattern?: string;
  minimum?: number;
  const?: unknown;
  enum?: unknown[];
}
interface Header {
  $ref?: string;
  schema?: HeaderSchema;
}
interface Response {
  $ref?: string;
  content?: Record<string, unknown>;
  headers?: Record<string, Header>;
}
interface Operation {
  operationId: string;
  security?: unknown[];
  responses: Record<string, Response>;
}
interface Document {
  paths: Record<string, Record<string, Operation>>;
  components: {
    schemas: { HealthResponse: Schema };
    responses?: Record<string, Response>;
    headers?: Record<string, Header>;
  };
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
function resolve(document: Document, response: Response): Response {
  const name = response.$ref?.split('/').pop();
  return name ? (document.components.responses?.[name] ?? {}) : response;
}
// @nestjs/swagger emits OpenAPI 3.0, where `enum: [value]` stands for 3.1 `const`.
function headerSchema(document: Document, header: Header | undefined): HeaderSchema {
  const name = header?.$ref?.split('/').pop();
  const schema = (name ? document.components.headers?.[name] : header)?.schema ?? {};
  const { const: constant, ...rest } = schema;
  return constant === undefined ? rest : { ...rest, enum: [constant] };
}
function keys(record: Record<string, unknown> | undefined): string[] {
  return Object.keys(record ?? {}).sort();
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
  it('matches security requirements, response media types and response headers', () => {
    const actual = operations(generated);
    for (const [key, operation] of operations(contract)) {
      const candidate = actual.get(key);
      expect(candidate?.security, `${key} security`).toEqual(operation.security);
      for (const [status, response] of Object.entries(operation.responses)) {
        const expected = resolve(contract, response);
        const generatedResponse = resolve(generated, candidate?.responses[status] ?? {});
        expect(keys(generatedResponse.content), `${key} ${status} media types`).toEqual(
          keys(expected.content),
        );
        expect(keys(generatedResponse.headers), `${key} ${status} headers`).toEqual(
          keys(expected.headers),
        );
        for (const name of keys(expected.headers)) {
          expect(
            headerSchema(generated, generatedResponse.headers?.[name]),
            `${key} ${status} ${name} schema`,
          ).toEqual(headerSchema(contract, expected.headers?.[name]));
        }
      }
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
