import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import type { WorkerEnv } from '@repo/config';
import type { Logger } from '@repo/observability';
import { createBullMqConnection, createQueues, QueueNames, type QueueRegistry } from '@repo/queue';
import { Worker } from 'bullmq';

import { WORKER_ENV, WORKER_LOGGER } from '../config/worker.config';
import { emailProcessor } from '../processors/email.processor';
import { resumeParseProcessor } from '../processors/resume-parse.processor';
import { sessionScoringProcessor } from '../processors/session-scoring.processor';
import { sttProcessor } from '../processors/stt.processor';

/**
 * Owns the BullMQ queues + workers. The API enqueues jobs; this service
 * registers the processors that consume them.
 */
@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly queues: QueueRegistry;
  private readonly workers: Worker[] = [];
  private readonly redisUrls: string[] = [];

  constructor(
    @Inject(WORKER_ENV) private readonly env: WorkerEnv,
    @Inject(WORKER_LOGGER) private readonly logger: Logger,
  ) {
    this.queues = createQueues(env.REDIS_URL);
  }

  /** Registers all processors and starts consuming. Called once at boot. */
  registerProcessors(): void {
    const concurrency = this.env.WORKER_CONCURRENCY;

    this.workers.push(
      new Worker(QueueNames.sessionScoring, sessionScoringProcessor(this.logger), {
        connection: this.newConnection(),
        concurrency,
      }),
      new Worker(QueueNames.resumeParse, resumeParseProcessor(this.logger), {
        connection: this.newConnection(),
        concurrency,
      }),
      new Worker(QueueNames.stt, sttProcessor(this.logger), {
        connection: this.newConnection(),
        concurrency,
      }),
      new Worker(QueueNames.email, emailProcessor(this.logger), {
        connection: this.newConnection(),
        concurrency: 8,
      }),
    );

    this.logger.info({ queues: Object.values(QueueNames) }, 'processors registered');
  }

  private newConnection(): ReturnType<typeof createBullMqConnection> {
    const connection = createBullMqConnection(this.env.REDIS_URL);
    this.redisUrls.push(connection.options.host ?? this.env.REDIS_URL);
    return connection;
  }

  async onModuleDestroy(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.close()));
    this.logger.info('all workers closed');
  }
}
