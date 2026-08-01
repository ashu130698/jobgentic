import type { Logger } from '@repo/observability';
import type { EmailJobPayload } from '@repo/queue';
import type { Job } from 'bullmq';

/**
 * Email processor.
 *
 * The auth module currently sends verification/reset emails inline via
 * @repo/email (they are small and low-volume). This queue is the path for
 * high-volume transactional mail (session summaries, plan changes, retention
 * nudges) in later phases.
 */
export function emailProcessor(logger: Logger) {
  return async (job: Job<EmailJobPayload>): Promise<{ ok: true }> => {
    logger.info({ jobId: job.id, to: job.data.to, channel: job.data.channel }, '[email] job received');
    return { ok: true };
  };
}
