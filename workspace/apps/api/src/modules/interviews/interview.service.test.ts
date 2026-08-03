import { describe, expect, it, vi } from 'vitest';

import { InterviewService } from './interview.service';

const mockCreateSession = vi.fn().mockResolvedValue({
  id: 'session-1',
  userId: 'user-1',
  title: 'Test',
  status: 'DRAFT',
  configJson: { role: 'Engineer', difficulty: 'MEDIUM', questionTypes: ['TECHNICAL', 'BEHAVIORAL'], count: 2 },
  totalQuestions: 2,
  completedQuestions: 0,
  overallScore: null,
  createdAt: new Date(),
  updatedAt: new Date(),
});

const mockFindById = vi.fn().mockResolvedValue(null);
const mockFindQuestionsBySession = vi.fn().mockResolvedValue([]);
const mockUpdate = vi.fn().mockResolvedValue({});
const mockCreateQuestion = vi.fn().mockResolvedValue({});
const mockFindByUser = vi.fn().mockResolvedValue([]);

vi.mock('@repo/ai', () => ({
  createAiProvider: vi.fn(() => ({
    generate: vi.fn().mockResolvedValue({
      content: JSON.stringify([
        {
          questionText: 'Tell me about a time you solved a difficult technical problem.',
          type: 'BEHAVIORAL',
          difficulty: 'MEDIUM',
          context: { followUpHint: 'Ask for specifics', expectedFocus: 'Problem-solving approach' },
        },
        {
          questionText: 'Explain the architecture of a scalable web application.',
          type: 'TECHNICAL',
          difficulty: 'HARD',
          context: { followUpHint: 'Probe on trade-offs', expectedFocus: 'System design knowledge' },
        },
      ]),
      usage: { inputTokens: 100, outputTokens: 200 },
    }),
  })),
}));

vi.mock('@repo/db', () => ({
  InterviewRepository: vi.fn().mockImplementation(() => ({
    createSession: mockCreateSession,
    findById: mockFindById,
    findQuestionsBySession: mockFindQuestionsBySession,
    update: mockUpdate,
    createQuestion: mockCreateQuestion,
    findByUser: mockFindByUser,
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

describe('InterviewService', () => {
  it('creates a session with the correct config', async () => {
    const service = new InterviewService();
    const result = await service.createSession({
      userId: 'user-1',
      title: 'Backend Engineer Interview',
      config: { role: 'Backend Engineer', difficulty: 'MEDIUM', questionTypes: ['TECHNICAL', 'BEHAVIORAL'], count: 5 },
    });

    expect(result.title).toBe('Backend Engineer Interview');
    expect(result.config.role).toBe('Backend Engineer');
    expect(result.config.count).toBe(5);
  });

  it('throws when session is not found during question generation', async () => {
    const service = new InterviewService();
    await expect(
      service.generateQuestions({ sessionId: 'nonexistent', resumeText: 'resume', jobDescription: 'jd' }),
    ).rejects.toThrow('Interview session not found.');
  });

  it('throws when questions have already been generated', async () => {
    const service = new InterviewService();
    mockFindById = vi.fn().mockResolvedValue({
      id: 'session-1',
      status: 'IN_PROGRESS',
      configJson: { role: 'Engineer', difficulty: 'MEDIUM', questionTypes: ['TECHNICAL'], count: 2 },
    });

    await expect(
      service.generateQuestions({ sessionId: 'session-1', resumeText: 'resume', jobDescription: 'jd' }),
    ).rejects.toThrow('Questions have already been generated for this session.');
  });

  it('throws when AI returns non-JSON content', async () => {
    const service = new InterviewService();
    mockFindById = vi.fn().mockResolvedValue({
      id: 'session-1',
      status: 'DRAFT',
      configJson: { role: 'Engineer', difficulty: 'MEDIUM', questionTypes: ['TECHNICAL'], count: 2 },
    });

    const { createAiProvider } = await import('@repo/ai');
    const mockAi = createAiProvider();
    mockAi.generate = vi.fn().mockResolvedValue({
      content: 'This is not JSON',
      usage: { inputTokens: 100, outputTokens: 50 },
    });

    await expect(
      service.generateQuestions({ sessionId: 'session-1', resumeText: 'resume', jobDescription: 'jd' }),
    ).rejects.toThrow('The AI returned an unreadable result.');
  });
});