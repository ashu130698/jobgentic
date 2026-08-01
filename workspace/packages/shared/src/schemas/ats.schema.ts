import { z } from 'zod';

// ---------------------------------------------------------------------------
// ATS match request
// ---------------------------------------------------------------------------

export const atsMatchInputSchema = z.object({
  resumeText: z.string().trim().min(1).max(100_000).optional(),
  jobTitle: z.string().trim().min(1).max(200).optional(),
  jobDescription: z.string().trim().min(50).max(50_000, 'Job description is too long (max 50k chars).'),
});

export type AtsMatchInput = z.infer<typeof atsMatchInputSchema>;

/** Resume-scoped variant: the resume is loaded from storage metadata by id. */
export const atsMatchForResumeSchema = z.object({
  jobTitle: z.string().trim().min(1).max(200).optional(),
  jobDescription: z.string().trim().min(50).max(50_000, 'Job description is too long (max 50k chars).'),
});

export type AtsMatchForResumeInput = z.infer<typeof atsMatchForResumeSchema>;

// ---------------------------------------------------------------------------
// ATS match result (LLM output, validated before it reaches the client)
// ---------------------------------------------------------------------------

export const atsDimensionSchema = z.object({
  name: z.string().trim().min(1).max(100),
  score: z.number().int().min(0).max(100),
  /** Share of the overall score this dimension represents (percent). */
  weight: z.number().int().min(1).max(100),
});

export type AtsDimension = z.infer<typeof atsDimensionSchema>;

export const atsResultSchema = z.object({
  /** Overall match 0–100. */
  score: z.number().int().min(0).max(100),
  summary: z.string().trim().min(1).max(2000),
  dimensions: z.array(atsDimensionSchema).max(10),
  matchedKeywords: z.array(z.string().trim().min(1)).max(100),
  missingKeywords: z.array(z.string().trim().min(1)).max(100),
  strengths: z.array(z.string().trim().min(1)).max(20),
  gaps: z.array(z.string().trim().min(1)).max(20),
  suggestions: z.array(z.string().trim().min(1)).max(20),
});

export type AtsMatchResult = z.infer<typeof atsResultSchema>;
