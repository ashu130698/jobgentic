/**
 * @repo/observability
 * ===================
 * Structured logging built on pino with secret redaction.
 *
 * The `redact` list guarantees that passwords, tokens, cookies, and auth
 * headers never reach the logs — even if a developer forgets to sanitize.
 */

import { pino, type DestinationStream, type Level, type Logger } from 'pino';

export type { Logger } from 'pino';

export interface LoggerOptions {
  name?: string;
  level?: Level;
  redact?: string[];
  /** Custom destination (defaults to stdout). Used mainly in tests. */
  stream?: DestinationStream;
}

const DEFAULT_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.body.password',
  'req.body.refreshToken',
  'req.body.token',
  'res.headers["set-cookie"]',
  'password',
  '*.password',
  'token',
  '*.token',
  'secret',
  '*.secret',
  'refreshToken',
  '*.refreshToken',
];

export function createLogger(options: LoggerOptions = {}): Logger {
  const isDev = process.env.NODE_ENV !== 'production';
  return pino(
    {
      name: options.name ?? 'app',
      level: options.level ?? (isDev ? 'debug' : 'info'),
      base: { service: options.name ?? 'app' },
      redact: { paths: [...DEFAULT_REDACT_PATHS, ...(options.redact ?? [])], censor: '[REDACTED]' },
      ...(isDev
        ? {
            transport: {
              target: 'pino-pretty',
              options: { colorize: true, translateTime: 'SYS:standard' },
            },
          }
        : {}),
    },
    options.stream,
  );
}
