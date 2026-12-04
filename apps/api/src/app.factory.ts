import { ConsoleLogger } from '@nestjs/common';
import type { NestApplicationOptions, Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module.js';
import type { Env } from './platform/config/env.schema.js';
import { configureHttpPlatform } from './platform/http/security.js';
import { getLogLevels } from './platform/logging/log-levels.js';
import { setupSwagger } from './platform/openapi/swagger.js';

export async function createApp(rootModule: Type = AppModule): Promise<NestExpressApplication> {
  const options: Pick<
    NestApplicationOptions,
    'abortOnError' | 'bodyParser' | 'bufferLogs' | 'logger'
  > = {
    // Boot failures reject here and reach the fatal Bootstrap log in main.ts.
    abortOnError: false,
    bodyParser: false,
    bufferLogs: true,
    // The config is not validated yet, so only an explicit development value keeps
    // human-readable output; boot failures are JSON everywhere else (spec 0001 §11).
    logger: new ConsoleLogger({
      json: process.env['NODE_ENV'] !== 'development',
      logLevels: ['log', 'warn', 'error', 'fatal'],
    }),
  };
  const app = await NestFactory.create<NestExpressApplication>(rootModule, options);
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const nodeEnv = config.get('NODE_ENV', { infer: true });

  app.useLogger(
    new ConsoleLogger({
      json: nodeEnv !== 'development',
      logLevels: getLogLevels(config.get('LOG_LEVEL', { infer: true })),
    }),
  );
  configureHttpPlatform(app, { NODE_ENV: nodeEnv });
  setupSwagger(app, nodeEnv);

  return app;
}
