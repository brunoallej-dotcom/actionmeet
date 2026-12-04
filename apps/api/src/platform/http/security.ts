import type { IncomingMessage } from 'node:http';
import { MIMEType } from 'node:util';

import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import type { HelmetOptions } from 'helmet';

import type { Env } from '../config/env.schema.js';
import { requestIdMiddleware } from './request-id.middleware.js';

const helmetOptions = {
  strictTransportSecurity: { maxAge: 63072000, includeSubDomains: true, preload: true },
  xFrameOptions: { action: 'deny' },
  referrerPolicy: { policy: 'no-referrer' },
  crossOriginResourcePolicy: { policy: 'same-origin' },
} satisfies HelmetOptions;

const apiHelmet = helmet({
  ...helmetOptions,
  contentSecurityPolicy: {
    useDefaults: false,
    directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
  },
});

const docsHelmet = helmet({
  ...helmetOptions,
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      frameAncestors: ["'none'"],
    },
  },
});

const bodylessMethods = new Set(['GET', 'HEAD']);

function parsesBodyOf(essence: string): (request: IncomingMessage) => boolean {
  return (request) => {
    if (bodylessMethods.has(request.method ?? '')) return false;
    const contentType = request.headers['content-type'];
    if (!contentType) return false;
    try {
      return new MIMEType(contentType).essence === essence;
    } catch {
      return false;
    }
  };
}

function isDocsPath(path: string): boolean {
  return path === '/docs' || path.startsWith('/docs/') || path === '/docs-json';
}

export function configureHttpPlatform(
  app: NestExpressApplication,
  env: Pick<Env, 'NODE_ENV'>,
): void {
  app.disable('x-powered-by');
  app.use(requestIdMiddleware);
  app.use((request: Request, response: Response, next: NextFunction) => {
    const securityHeaders =
      env.NODE_ENV === 'development' && isDocsPath(request.path) ? docsHelmet : apiHelmet;
    securityHeaders(request, response, (error?: unknown) => {
      const policy = response.getHeader('Content-Security-Policy');
      if (typeof policy === 'string') {
        response.setHeader('Content-Security-Policy', policy.replaceAll(';', '; '));
      }
      next(error);
    });
  });
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    );
    next();
  });
  app.useBodyParser('json', { limit: '100kb', type: parsesBodyOf('application/json') });
  app.useBodyParser('urlencoded', {
    limit: '100kb',
    type: parsesBodyOf('application/x-www-form-urlencoded'),
  });
}
