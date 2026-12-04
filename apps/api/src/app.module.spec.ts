import { Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';

import { AppModule } from './app.module.js';

@Injectable()
class Dependency {
  read(): string {
    return 'dependency resolved';
  }
}

@Injectable()
class Consumer {
  constructor(private readonly dependency: Dependency) {}

  read(): string {
    return this.dependency.read();
  }
}

describe('DI metadata smoke', () => {
  it('injects a constructor dependency using emitted metadata', async () => {
    const module = await Test.createTestingModule({ providers: [Consumer, Dependency] }).compile();

    try {
      expect(module.get(Consumer).read()).toBe('dependency resolved');
    } finally {
      await module.close();
    }
  });

  it('compiles AppModule', async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();

    try {
      expect(module.get(AppModule)).toBeInstanceOf(AppModule);
    } finally {
      await module.close();
    }
  });
});
