import { z } from 'zod';

const questionTypeSchema = z.enum(['TECHNICAL', 'BEHAVIORAL', 'EXPERIENTIAL', 'SITUATIONAL']);
const difficultySchema = z.enum(['EASY', 'MEDIUM', 'HARD']);
const sessionStatusSchema = z.enum(['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'EXPIRED']);

export const interviewConfigSchema = z.object({
  role: z.string().trim().min(1).max(120),
  difficulty: difficultySchema,
  questionTypes: z.array(questionTypeSchema).min(1).max(4),
  count: z.number().int().min(5).max(7),
});

export type InterviewConfig = z.infer<typeof interviewConfigSchema>;

export const interviewQuestionSchema = z.object({
  id: z.string().uuid(),
  questionText: z.string().trim().min(1).max(5000),
  type: questionTypeSchema,
  difficulty: difficultySchema,
  orderIndex: z.number().int().min(0),
  context: z.record(z.unknown()).optional(),
});

export type InterviewQuestion = z.infer<typeof interviewQuestionSchema>;

export const answerSubmissionSchema = z.object({
  answerText: z.string().trim().min(10).max(10000),
});

export type AnswerSubmission = z.infer<typeof answerSubmissionSchema>;

export const evaluationDimensionsSchema = z.object({
  relevance: z.number().int().min(0).max(100),
  clarity: z.number().int().min(0).max(100),
  depth: z.number().int().min(0).max(100),
  communication: z.number().int().min(0).max(100),
});

export const evaluationResultSchema = z.object({
  questionId: z.string().uuid(),
  score: z.number().int().min(0).max(100),
  dimensions: evaluationDimensionsSchema,
  strengths: z.array(z.string().trim().min(1).max(500)).min(1).max(5),
  weaknesses: z.array(z.string().trim().min(1).max(500)).min(1).max(5),
  suggestions: z.array(z.string().trim().min(1).max(500)).min(1).max(5),
});

export type EvaluationResult = z.infer<typeof evaluationResultSchema>;

export const interviewSessionResponseSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  title: z.string(),
  status: sessionStatusSchema,
  config: interviewConfigSchema,
  totalQuestions: z.number().int().min(0),
  completedQuestions: z.number().int().min(0),
  overallScore: z.number().int().min(0).max(100).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type InterviewSessionResponse = z.infer<typeof interviewSessionResponseSchema>;