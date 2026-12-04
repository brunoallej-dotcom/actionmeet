import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { createApp } from './app.factory.js';
import type { Env } from './platform/config/env.schema.js';

async function bootstrap(): Promise<void> {
  const app = await createApp();
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.enableShutdownHooks(undefined, { useProcessExit: true });
  await app.listen(config.get('PORT', { infer: true }), config.get('HOST', { infer: true }));
}

void bootstrap().catch((error: unknown) => {
  const logger = new Logger('Bootstrap');
  if (error instanceof Error) {
    logger.fatal(`${error.name}: ${error.message}`);
  } else {
    logger.fatal('Bootstrap failed with a non-Error value');
  }
  process.exitCode = 1;
});
