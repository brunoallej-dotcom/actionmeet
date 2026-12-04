import { z } from 'zod';

const emptyAsUndefined = (value: unknown): unknown => (value === '' ? undefined : value);
const withDefault = <T extends z.ZodType>(schema: T) => z.preprocess(emptyAsUndefined, schema);

export const envSchema = z.object({
  NODE_ENV: withDefault(z.enum(['development', 'test', 'production']).default('production')),
  HOST: withDefault(z.string().trim().min(1).default('127.0.0.1')),
  PORT: withDefault(z.coerce.number().int().min(1).max(65535).default(3000)),
  LOG_LEVEL: withDefault(
    z.enum(['fatal', 'error', 'warn', 'log', 'debug', 'verbose']).default('log'),
  ),
  THROTTLE_TTL_MS: withDefault(z.coerce.number().int().min(1000).default(60000)),
  THROTTLE_LIMIT: withDefault(z.coerce.number().int().min(1).default(100)),
});

export type Env = z.infer<typeof envSchema>;

const reasons: Record<keyof Env, string> = {
  NODE_ENV: 'expected development, test, or production',
  HOST: 'expected a non-empty host',
  PORT: 'expected integer between 1 and 65535',
  LOG_LEVEL: 'expected a supported log level',
  THROTTLE_TTL_MS: 'expected integer at least 1000',
  THROTTLE_LIMIT: 'expected integer at least 1',
};

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const key = issue.path[0] as keyof Env;
      return `${key} (${reasons[key]})`;
    });
    throw new Error(`Invalid environment configuration: ${problems.join('; ')}`);
  }
  return result.data;
}
