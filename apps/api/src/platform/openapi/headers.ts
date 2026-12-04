import type { HeaderObject } from '@nestjs/swagger';

// Mirrors components.headers in contracts/openapi.v1.yaml, the source of truth.
export const requestIdHeader: HeaderObject = {
  description:
    'Correlation id. An inbound X-Request-Id is echoed only when it matches ' +
    '^[A-Za-z0-9_-]{1,64}$; otherwise the server generates a UUID v4.',
  schema: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,64}$' },
};

export const noStoreHeader: HeaderObject = {
  schema: { type: 'string', enum: ['no-store'] },
};

export const retryAfterHeader: HeaderObject = {
  description: 'Seconds until the client may retry.',
  schema: { type: 'integer', minimum: 0 },
};
