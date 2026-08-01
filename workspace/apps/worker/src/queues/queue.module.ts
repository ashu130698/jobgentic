import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import type { Logger } from '@repo/observability';

import { WORKER_LOGGER } from '../config/worker.config';

import { QueueService } from './queue.service';

/**
 * @Global queue module: exposes a single QueueService instance (and therefore
 * a single set of Redis connections) to every processor.
 */
@Global()
@Module({
  providers: [QueueService],
  exports: [QueueService],
})
export class QueueModule implements OnApplicationShutdown {
  constructor(@Inject(WORKER_LOGGER) private readonly logger: Logger) {}

  onApplicationShutdown(_signal?: string): void {
    // Ioredis connections are closed by QueueService.disconnect().
    this.logger.info('queue module shutting down');
  }
}
