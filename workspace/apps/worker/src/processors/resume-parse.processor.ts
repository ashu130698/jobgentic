import type { Logger } from '@repo/observability';
import type { ResumeParseJobPayload } from '@repo/queue';
import type { Job } from 'bullmq';

/**
 * Resume parsing processor.
 *
 * Phase 3 replaces this stub with: download from object storage -> extract
 * text (PDF parsing) -> LLM-structured extraction -> persist resume_parses.
 */
export function resumeParseProcessor(logger: Logger) {
  return async (job: Job<ResumeParseJobPayload>): Promise<{ ok: true }> => {
    logger.info({ jobId: job.id, resumeId: job.data.resumeId }, '[resume-parse] job received');
    return { ok: true };
  };
}
