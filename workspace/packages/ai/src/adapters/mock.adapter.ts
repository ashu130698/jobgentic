import type { AiProvider, GenerateRequest, GenerateResponse } from '../types';

export interface MockAdapterOptions {
  /** Simulated latency in ms (default 0 — instant, for tests/local dev). */
  delayMs?: number;
  /**
   * Custom response generator. Defaults to a task-aware deterministic mock
   * so local development works end-to-end without an API key.
   */
  handler?: (request: GenerateRequest) => string;
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Detectable marker the ATS prompt embeds in the system message. */
const ATS_TASK_MARKER = '"task":"ats_match"';

/**
 * A deterministic, realistic ATS match response. Weighted dimensions sum to
 * 72 so the overall score is internally consistent.
 */
const ATS_MOCK_RESPONSE = JSON.stringify({
  score: 72,
  summary:
    'The candidate matches the core skill requirements and shows relevant project experience. ' +
    'A few infrastructure and cloud gaps remain.',
  dimensions: [
    { name: 'skills_match', score: 78, weight: 40 },
    { name: 'experience', score: 70, weight: 25 },
    { name: 'education', score: 60, weight: 15 },
    { name: 'soft_skills', score: 75, weight: 10 },
    { name: 'resume_quality', score: 65, weight: 10 },
  ],
  matchedKeywords: ['typescript', 'node.js', 'react', 'postgresql'],
  missingKeywords: ['docker', 'kubernetes', 'aws'],
  strengths: ['Strong full-stack TypeScript experience', 'Clear ownership of shipped features'],
  gaps: ['No containerization evidence', 'Cloud experience not demonstrated'],
  suggestions: [
    'Add a Docker/Kubernetes section to match the infrastructure requirement',
    'Quantify the impact of shipped features with metrics',
  ],
});

/**
 * Mock adapter — the offline fallback. Returns deterministic, task-aware
 * responses so the whole pipeline (upload → parse → ATS) is exercisable with
 * no external provider and no network access.
 */
export class MockAdapter implements AiProvider {
  readonly name = 'mock' as const;

  private readonly delayMs: number;
  private readonly handler: (request: GenerateRequest) => string;

  constructor(options: MockAdapterOptions = {}) {
    this.delayMs = options.delayMs ?? 0;
    this.handler = options.handler ?? defaultMockHandler;
  }

  async generate(request: GenerateRequest): Promise<GenerateResponse> {
    if (this.delayMs > 0) await sleep(this.delayMs);
    return {
      provider: 'mock',
      model: request.model,
      content: this.handler(request),
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  }
}

function defaultMockHandler(request: GenerateRequest): string {
  const joined = request.messages.map((m) => m.content).join('\n');
  if (joined.includes(ATS_TASK_MARKER)) {
    return ATS_MOCK_RESPONSE;
  }
  return JSON.stringify({
    reply: 'Mock LLM response — configure OPENROUTER_API_KEY to use a real model.',
    echo: request.messages.at(-1)?.content.slice(0, 200),
  });
}
