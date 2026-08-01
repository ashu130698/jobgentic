import type { Logger } from '@repo/observability';
import type { SessionScoringJobPayload } from '@repo/queue';
import type { Job } from 'bullmq';

/**
 * Session scoring processor.
 *
 * Phase 3 (interview engine) will replace this stub with the real pipeline:
 *   - read session + answers from the DB
 *   - call the LLM (via @repo/ai) to score each answer + generate the report
 *   - persist answer_analytics + session_reports
 *   - record AI usage in usage_logs
 */
export function sessionScoringProcessor(logger: Logger) {
  return async (job: Job<SessionScoringJobPayload>): Promise<{ ok: true }> => {
    logger.info({ jobId: job.id, sessionId: job.data.sessionId }, '[session-scoring] job received');
    return { ok: true };
  };
}
