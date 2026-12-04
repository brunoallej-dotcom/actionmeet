import { afterEach, describe, expect, it, vi } from 'vitest';

import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  afterEach(() => vi.useRealTimers());
  it('returns the current UTC time and ok status', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T14:00:00.000Z'));
    expect(new HealthController().read()).toEqual({
      status: 'ok',
      timestamp: '2026-12-04T14:00:00.000Z',
    });
  });
});
