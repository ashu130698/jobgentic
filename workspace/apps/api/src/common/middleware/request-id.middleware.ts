import { randomUUID } from 'node:crypto';

import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Correlates a request across logs, errors, and downstream services. */
      requestId?: string;
    }
  }
}

/**
 * Assigns (or propagates) a request id:
 *   - honours an inbound `x-request-id` header so upstream proxies/clients can
 *     correlate end-to-end
 *   - otherwise generates a UUID
 * Exposes it back on the response header `x-request-id`.
 */
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const inbound = req.headers['x-request-id'];
    const requestId = typeof inbound === 'string' && inbound.length > 0 ? inbound : randomUUID();
    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);
    next();
  }
}
