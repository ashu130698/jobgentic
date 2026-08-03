import { describe, expect, it, vi } from 'vitest';

import { AnswerEvaluatorService } from './evaluator.service';

const mockFindQuestionById = vi.fn().mockResolvedValue({
  id: 'question-1',
  sessionId: 'session-1',
  questionText: 'Tell me about a time you solved a difficult problem.',
  type: 'BEHAVIORAL',
  difficulty: 'MEDIUM',
  orderIndex: 0,
});

const mockCreateAnswer = vi.fn().mockResolvedValue({});
const mockFindQuestionsBySession = vi.fn().mockResolvedValue([]);
const mockFindAnswersBySession = vi.fn().mockResolvedValue([]);
const mockUpdate = vi.fn().mockResolvedValue({});

vi.mock('@repo/ai', () => ({
  createAiProvider: vi.fn(() => ({
    generate: vi.fn().mockResolvedValue({
      content: JSON.stringify({
        score: 85,
        dimensions: { relevance: 90, clarity: 80, depth: 85, communication: 85 },
        strengths: ['Clear structure', 'Relevant experience cited', 'Good use of STAR method'],
        weaknesses: ['Could provide more specific metrics', 'Answer was slightly too long'],
        suggestions: ['Quantify your achievements with numbers', 'Keep answers concise and focused'],
      }),
      usage: { inputTokens: 150, outputTokens: 300 },
    }),
  })),
}));

vi.mock('@repo/db', () => ({
  InterviewRepository: vi.fn().mockImplementation(() => ({
    findQuestionById: mockFindQuestionById,
    createAnswer: mockCreateAnswer,
    findQuestionsBySession: mockFindQuestionsBySession,
    findAnswersBySession: mockFindAnswersBySession,
    update: mockUpdate,
  })),
  withTransaction: vi.fn().mockImplementation((fn) => fn({})),
}));

vi.mock('@repo/config', () => ({
  ENV: Symbol('ENV'),
  loadApiEnv: () => ({ OPENROUTER_MODEL: 'test-model', NODE_ENV: 'test' }),
}));

vi.mock('@repo/observability', () => ({
  APP_LOGGER: Symbol('APP_LOGGER'),
  createLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}));

describe('AnswerEvaluatorService', () => {
  it('evaluates an answer and returns a structured result', async () => {
    const service = new AnswerEvaluatorService();
    const result = await service.evaluate({
      questionId: 'question-1',
      questionText: 'Tell me about a time you solved a difficult problem.',
      answerText: 'I faced a critical bug in production that affected 10,000 users. I identified the root cause within 30 minutes by analyzing the logs, implemented a hotfix, and verified the fix with the QA team. The issue was resolved within 2 hours.',
      resumeText: 'Senior Engineer with 5 years of experience in distributed systems.',
      jobDescription: 'Looking for a senior engineer with strong problem-solving skills.',
    });

    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.dimensions).toBeDefined();
    expect(result.dimensions.relevance).toBeGreaterThanOrEqual(0);
    expect(result.dimensions.relevance).toBeLessThanOrEqual(100);
    expect(result.strengths).toBeInstanceOf(Array);
    expect(result.weaknesses).toBeInstanceOf(Array);
    expect(result.suggestions).toBeInstanceOf(Array);
  });

  it('throws when question is not found', async () => {
    const service = new AnswerEvaluatorService();
    mockFindQuestionById = vi.fn().mockResolvedValue(null);

    await expect(
      service.evaluate({
        questionId: 'nonexistent',
        questionText: 'Test question',
        answerText: 'Test answer',
        resumeText: 'resume',
        jobDescription: 'jd',
      }),
    ).rejects.toThrow('Question not found.');
  });

  it('getEvaluations returns an array', async () => {
    const service = new AnswerEvaluatorService();
    const result = await service.getEvaluations('session-1');
    expect(result).toBeInstanceOf(Array);
  });
});