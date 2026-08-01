import type { Request } from 'express';

/** Request metadata captured for security telemetry on issued tokens. */
export interface RequestContext {
  ip?: string;
  userAgent?: string;
}

/** Extracts the context we want to persist for audit/security purposes. */
export function extractRequestContext(req: Request): RequestContext {
  const xForwardedFor = req.headers['x-forwarded-for'];
  const ip =
    typeof xForwardedFor === 'string' && xForwardedFor.length > 0
      ? xForwardedFor.split(',')[0].trim()
      : req.ip;

  return {
    ip,
    userAgent: req.headers['user-agent'],
  };
}
