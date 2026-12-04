import { describe, expect, it } from 'vitest';

import { validateEnv } from './env.schema.js';

describe('validateEnv', () => {
  it('uses defaults for missing and empty values', () => {
    const defaults = {
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: 3000,
      LOG_LEVEL: 'log',
      THROTTLE_TTL_MS: 60000,
      THROTTLE_LIMIT: 100,
    };
    expect(validateEnv({})).toEqual(defaults);
    expect(
      validateEnv({
        NODE_ENV: '',
        HOST: '',
        PORT: '',
        LOG_LEVEL: '',
        THROTTLE_TTL_MS: '',
        THROTTLE_LIMIT: '',
      }),
    ).toEqual(defaults);
  });

  it('coerces valid strings and strips unknown keys', () => {
    expect(
      validateEnv({
        NODE_ENV: 'test',
        HOST: ' localhost ',
        PORT: '8080',
        LOG_LEVEL: 'debug',
        THROTTLE_TTL_MS: '1000',
        THROTTLE_LIMIT: '1',
        PATH: 'ignored',
        FOO: 'ignored',
      }),
    ).toEqual({
      NODE_ENV: 'test',
      HOST: 'localhost',
      PORT: 8080,
      LOG_LEVEL: 'debug',
      THROTTLE_TTL_MS: 1000,
      THROTTLE_LIMIT: 1,
    });
  });

  it.each([
    ['PORT', 'S3NT1NEL'],
    ['PORT', '0'],
    ['PORT', '70000'],
    ['PORT', '3000.5'],
    ['NODE_ENV', 'S3NT1NEL'],
    ['LOG_LEVEL', 'S3NT1NEL'],
    ['THROTTLE_TTL_MS', '999'],
    ['THROTTLE_LIMIT', '0'],
    ['HOST', '   '],
  ])('rejects invalid %s without revealing the value', (key, value) => {
    try {
      validateEnv({ [key]: value });
      expect.fail('expected validation to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      const message = (error as Error).message;
      expect(message).toContain(key);
      expect(message).not.toContain(value);
    }
  });

  it('reports all invalid keys', () => {
    expect(() => validateEnv({ PORT: 'bad', NODE_ENV: 'bad', HOST: '   ' })).toThrow(
      /NODE_ENV.*HOST.*PORT/,
    );
  });
});
