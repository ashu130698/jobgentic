import { NestFactory } from '@nestjs/core';
import { loadEnvFile } from '@repo/config';

import { WORKER_LOGGER } from './config/worker.config';
import { WorkerModule } from './worker.module';

/**
 * Worker bootstrap: a standalone Nest application context (no HTTP server).
 *
 * Responsibilities:
 *   - connect to Redis via @repo/queue
 *   - register BullMQ processors that consume jobs enqueued by the API
 *
 * The processors themselves land in Phase 3 (interview engine); for now they
 * are typed stubs that acknowledge jobs so the pipeline is verifiable.
 */
async function bootstrap(): Promise<void> {
  loadEnvFile(); // load repo-root .env before validating configuration
  const app = await NestFactory.createApplicationContext(WorkerModule);
  const logger = app.get(WORKER_LOGGER);
  logger.info('worker started, awaiting jobs');
}

bootstrap().catch((err) => {
  console.error('[worker] bootstrap failed', err);
  process.exit(1);
});
