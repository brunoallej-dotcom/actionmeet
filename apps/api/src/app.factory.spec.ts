import { Module } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

const failingProvider = {
  provide: 'FAILING_PROVIDER',
  useFactory: (): never => {
    throw new Error('boot failure 7731');
  },
};

@Module({ providers: [failingProvider] })
class FailingModule {}

describe('createApp', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('rejects on a boot failure with JSON logs instead of exiting the process', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
    const abort = vi.spyOn(process, 'abort').mockImplementation(() => undefined as never);
    const output: string[] = [];
    const capture = (chunk: unknown): boolean => {
      output.push(String(chunk));
      return true;
    };
    vi.spyOn(process.stdout, 'write').mockImplementation(capture);
    vi.spyOn(process.stderr, 'write').mockImplementation(capture);

    vi.resetModules();
    const { createApp } = await import('./app.factory.js');

    await expect(createApp(FailingModule)).rejects.toThrow('boot failure 7731');
    expect(exit).not.toHaveBeenCalled();
    expect(abort).not.toHaveBeenCalled();
    const lines = output.join('').split('\n').filter(Boolean);
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(() => JSON.parse(line) as unknown, line).not.toThrow();
    }
  });
});
