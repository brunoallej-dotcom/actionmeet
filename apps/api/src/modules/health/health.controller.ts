import { Controller, Get, Header } from '@nestjs/common';
import { ApiExtraModels, ApiOperation, ApiResponse, ApiTags, getSchemaPath } from '@nestjs/swagger';

import { Problem } from '../../platform/openapi/problem.js';
import { HealthResponse } from './health.response.js';

@ApiTags('health')
@ApiExtraModels(Problem)
@Controller('health')
export class HealthController {
  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ operationId: 'getHealth', summary: 'Liveness check' })
  @ApiResponse({ status: 200, description: 'The API process is up.', type: HealthResponse })
  @ApiResponse({
    status: 429,
    description: 'Rate limit exceeded.',
    content: { 'application/problem+json': { schema: { $ref: getSchemaPath(Problem) } } },
  })
  @ApiResponse({
    status: 500,
    description: 'Unexpected failure.',
    content: { 'application/problem+json': { schema: { $ref: getSchemaPath(Problem) } } },
  })
  read(): { status: 'ok'; timestamp: string } {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
