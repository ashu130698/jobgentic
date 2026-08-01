import type { Resume } from '@repo/db';
import type { ResumeUploadResponse } from '@repo/shared';

/**
 * Maps DB entities to the wire DTO. `sizeBytes` is stored as BigInt by Prisma
 * but returned as a JS number (safe well below Number.MAX_SAFE_INTEGER).
 */
export function toResumeSummary(
  resume: Pick<Resume, 'id' | 'originalFilename' | 'mimeType' | 'sizeBytes' | 'isCurrent' | 'createdAt'>,
  parseStatus: ResumeUploadResponse['parseStatus'],
  parseError: string | null,
): ResumeUploadResponse {
  return {
    id: resume.id,
    originalFilename: resume.originalFilename,
    mimeType: resume.mimeType,
    sizeBytes: Number(resume.sizeBytes),
    isCurrent: resume.isCurrent,
    parseStatus,
    parseError,
    createdAt: resume.createdAt.toISOString(),
  };
}
