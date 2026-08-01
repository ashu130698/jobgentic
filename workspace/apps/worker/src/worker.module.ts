import { Module } from '@nestjs/common';

import { WorkerConfigModule } from './config/worker.config';
import { QueueModule } from './queues/queue.module';

@Module({
  imports: [WorkerConfigModule, QueueModule],
})
export class WorkerModule {}
