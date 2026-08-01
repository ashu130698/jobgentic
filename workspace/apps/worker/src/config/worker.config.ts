import { Global, Module } from '@nestjs/common';
import { loadWorkerEnv, type WorkerEnv } from '@repo/config';
import { createLogger, type Logger } from '@repo/observability';

/** DI token for the validated worker environment. */
export const WORKER_ENV = Symbol('WORKER_ENV');

/** DI token for the worker logger. */
export const WORKER_LOGGER = Symbol('WORKER_LOGGER');

@Global()
@Module({
  providers: [
    { provide: WORKER_ENV, useFactory: (): WorkerEnv => loadWorkerEnv() },
    { provide: WORKER_LOGGER, useFactory: (): Logger => createLogger({ name: 'worker' }) },
  ],
  exports: [WORKER_ENV, WORKER_LOGGER],
})
export class WorkerConfigModule {}
