import { describe, expect, it } from 'vitest';

import { getLogLevels } from './log-levels.js';

describe('getLogLevels', () => {
  it.each([
    { minimum: 'verbose', expected: ['verbose', 'debug', 'log', 'warn', 'error', 'fatal'] },
    { minimum: 'debug', expected: ['debug', 'log', 'warn', 'error', 'fatal'] },
    { minimum: 'log', expected: ['log', 'warn', 'error', 'fatal'] },
    { minimum: 'warn', expected: ['warn', 'error', 'fatal'] },
    { minimum: 'error', expected: ['error', 'fatal'] },
    { minimum: 'fatal', expected: ['fatal'] },
  ] as const)('enables $minimum and higher', ({ minimum, expected }) => {
    expect(getLogLevels(minimum)).toEqual(expected);
  });
});
