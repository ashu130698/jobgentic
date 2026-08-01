import { z } from 'zod';

// ---------------------------------------------------------------------------
// Resume upload response (server → client)
// ---------------------------------------------------------------------------

export const resumeUploadResponseSchema = z.object({
  id: z.string().uuid(),
  originalFilename: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  isCurrent: z.boolean(),
  parseStatus: z.enum(['PENDING', 'SUCCEEDED', 'FAILED']),
  /** Friendly parse error when parseStatus === FAILED (password-protected, corrupted, …). */
  parseError: z.string().nullable(),
  createdAt: z.string(), // ISO 8601
});

export type ResumeUploadResponse = z.infer<typeof resumeUploadResponseSchema>;

/** Same shape; used for list endpoints. */
export const resumeSummarySchema = resumeUploadResponseSchema;
export type ResumeSummary = z.infer<typeof resumeSummarySchema>;
