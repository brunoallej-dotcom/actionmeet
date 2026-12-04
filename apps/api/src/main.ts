import { ConfigService } from '@nestjs/config';

import { createApp } from './app.factory.js';
import type { Env } from './platform/config/env.schema.js';

async function bootstrap(): Promise<void> {
  const app = await createApp();
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.enableShutdownHooks(undefined, { useProcessExit: true });
  await app.listen(config.get('PORT', { infer: true }), config.get('HOST', { infer: true }));
}

void bootstrap();
