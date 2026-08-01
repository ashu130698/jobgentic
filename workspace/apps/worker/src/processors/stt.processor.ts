import type { Logger } from '@repo/observability';
import type { SttJobPayload } from '@repo/queue';
import type { Job } from 'bullmq';

/**
 * Speech-to-text processor.
 *
 * Phase 3 replaces this stub with: download audio -> transcribe via @repo/stt
 * -> persist transcript + trigger per-answer scoring.
 */
export function sttProcessor(logger: Logger) {
  return async (job: Job<SttJobPayload>): Promise<{ ok: true }> => {
    logger.info({ jobId: job.id, sessionQuestionId: job.data.sessionQuestionId }, '[stt] job received');
    return { ok: true };
  };
}
