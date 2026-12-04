import { Controller, Get, Header } from '@nestjs/common';
import { ApiExtraModels, ApiOperation, ApiResponse, ApiTags, getSchemaPath } from '@nestjs/swagger';

import {
  noStoreHeader,
  requestIdHeader,
  retryAfterHeader,
} from '../../platform/openapi/headers.js';
import { Problem } from '../../platform/openapi/problem.js';
import { HealthResponse } from './health.response.js';

@ApiTags('health')
@ApiExtraModels(Problem)
@Controller('health')
export class HealthController {
  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    operationId: 'getHealth',
    summary: 'Liveness check',
    description:
      'Public by explicit decision: there is no authentication in this stage and ' +
      'orchestrators must reach this endpoint. It is still rate limited per IP. ' +
      'The body intentionally carries no version, hostname, uptime or environment data.',
    security: [],
  })
  @ApiResponse({
    status: 200,
    description: 'The API process is up.',
    type: HealthResponse,
    headers: { 'Cache-Control': noStoreHeader, 'X-Request-Id': requestIdHeader },
  })
  @ApiResponse({
    status: 429,
    description: 'Rate limit exceeded for this client IP.',
    headers: { 'Retry-After': retryAfterHeader, 'X-Request-Id': requestIdHeader },
    content: { 'application/problem+json': { schema: { $ref: getSchemaPath(Problem) } } },
  })
  @ApiResponse({
    status: 500,
    description: 'Unexpected failure. No internals are exposed.',
    headers: { 'X-Request-Id': requestIdHeader },
    content: { 'application/problem+json': { schema: { $ref: getSchemaPath(Problem) } } },
  })
  read(): { status: 'ok'; timestamp: string } {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
