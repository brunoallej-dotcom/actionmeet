import type { LogLevel } from '@nestjs/common';

import type { Env } from '../config/env.schema.js';

const levels: Env['LOG_LEVEL'][] = ['verbose', 'debug', 'log', 'warn', 'error', 'fatal'];

export function getLogLevels(minimum: Env['LOG_LEVEL']): LogLevel[] {
  return levels.slice(levels.indexOf(minimum));
}
