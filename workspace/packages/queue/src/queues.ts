import { Queue } from 'bullmq';

import { createBullMqConnection } from './connection';
import type {
  EmailJobPayload,
  ResumeParseJobPayload,
  SessionScoringJobPayload,
  SttJobPayload,
} from './jobs';

/** Canonical queue names — the single source of truth for producers+consumers. */
export const QueueNames = {
  sessionScoring: 'ai:session-scoring',
  resumeParse: 'ai:resume-parse',
  stt: 'ai:stt',
  email: 'outbound:email',
} as const;

export type QueueName = (typeof QueueNames)[keyof typeof QueueNames];

export interface QueueRegistry {
  sessionScoring: Queue<SessionScoringJobPayload>;
  resumeParse: Queue<ResumeParseJobPayload>;
  stt: Queue<SttJobPayload>;
  email: Queue<EmailJobPayload>;
}

/**
 * Builds all queues against a shared Redis connection.
 * Call once per process (API or worker) and reuse.
 */
export function createQueues(redisUrl: string): QueueRegistry {
  const connection = createBullMqConnection(redisUrl);

  return {
    sessionScoring: new Queue<SessionScoringJobPayload>(QueueNames.sessionScoring, { connection }),
    resumeParse: new Queue<ResumeParseJobPayload>(QueueNames.resumeParse, { connection }),
    stt: new Queue<SttJobPayload>(QueueNames.stt, { connection }),
    email: new Queue<EmailJobPayload>(QueueNames.email, { connection }),
  };
}
