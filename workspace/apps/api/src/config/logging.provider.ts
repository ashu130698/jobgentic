import { createLogger, type Logger } from '@repo/observability';

/** DI token for the shared API logger (pino with secret redaction). */
export const APP_LOGGER = Symbol('APP_LOGGER');

let singleton: Logger | null = null;

/**
 * Returns the API logger, creating it once. Kept as a plain function so both
 * main.ts (bootstrap) and the DI provider can share a single instance.
 */
export function appLoggerProvider(): Logger {
  if (!singleton) {
    singleton = createLogger({ name: 'api' });
  }
  return singleton;
}
