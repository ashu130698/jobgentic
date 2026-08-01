import { AiProviderError, type AiProvider } from '@repo/ai';
import type { ApiEnv } from '@repo/config';
import type { Logger } from '@repo/observability';
import type { AtsMatchResult } from '@repo/shared';
import { describe, expect, it, vi } from 'vitest';

import { AtsErrorCode } from './ats.errors';
import { extractJsonObject } from './ats.json';
import { AtsService } from './ats.service';

const validResult: AtsMatchResult = {
  score: 72,
  summary: 'Good match overall.',
  dimensions: [
    { name: 'skills_match', score: 78, weight: 40 },
    { name: 'experience', score: 70, weight: 25 },
  ],
  matchedKeywords: ['typescript'],
  missingKeywords: ['docker'],
  strengths: ['Strong TS experience'],
  gaps: ['No Docker'],
  suggestions: ['Add Docker section'],
};

function makeService(provider: Partial<AiProvider>): AtsService {
  const env = { OPENROUTER_MODEL: 'test-model' } as unknown as ApiEnv;
  const logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() } as unknown as Logger;
  const ai = { name: 'mock', generate: vi.fn(), ...provider } as unknown as AiProvider;
  return new AtsService(ai, env, logger);
}

const baseInput = {
  resumeText: 'Senior engineer with TypeScript, React, Node and Postgres experience.',
  jobDescription:
    'We are looking for a senior full-stack engineer with TypeScript, React, Node.js, PostgreSQL, Docker, and Kubernetes experience to own features end to end.',
};

describe('AtsService', () => {
  it('parses and validates a provider response', async () => {
    const service = makeService({
      generate: vi.fn(async () => ({
        provider: 'mock' as const,
        model: 'm',
        content: JSON.stringify(validResult),
        usage: { inputTokens: 1, outputTokens: 1 },
      })),
    });

    const result = await service.analyze(baseInput);
    expect(result.score).toBe(72);
    expect(result.missingKeywords).toContain('docker');
  });

  it('extracts JSON wrapped in markdown code fences', async () => {
    const service = makeService({
      generate: vi.fn(async () => ({
        provider: 'mock' as const,
        model: 'm',
        content: 'Here you go:\n```json\n' + JSON.stringify(validResult) + '\n```\n',
        usage: { inputTokens: 0, outputTokens: 0 },
      })),
    });

    const result = await service.analyze(baseInput);
    expect(result.score).toBe(72);
  });

  it('wraps provider failures in a friendly 502', async () => {
    const service = makeService({
      generate: vi.fn(async () => {
        throw new AiProviderError('OpenRouter is down', 503);
      }),
    });

    await expect(service.analyze(baseInput)).rejects.toMatchObject({
      name: 'AtsError',
      code: AtsErrorCode.PROVIDER_UNAVAILABLE,
      statusCode: 502,
      message: expect.stringContaining('unavailable'),
    });
  });

  it('rejects non-JSON provider output', async () => {
    const service = makeService({
      generate: vi.fn(async () => ({
        provider: 'mock' as const,
        model: 'm',
        content: 'sorry, no JSON here',
        usage: { inputTokens: 0, outputTokens: 0 },
      })),
    });

    await expect(service.analyze(baseInput)).rejects.toMatchObject({
      code: AtsErrorCode.INVALID_RESPONSE,
    });
  });

  it('rejects schema-invalid output (score out of range)', async () => {
    const service = makeService({
      generate: vi.fn(async () => ({
        provider: 'mock' as const,
        model: 'm',
        content: JSON.stringify({ ...validResult, score: 150 }),
        usage: { inputTokens: 0, outputTokens: 0 },
      })),
    });

    await expect(service.analyze(baseInput)).rejects.toMatchObject({ code: AtsErrorCode.INVALID_RESPONSE });
  });

  it('rejects an empty resume with a 422', async () => {
    const service = makeService({ generate: vi.fn() });
    await expect(service.analyze({ ...baseInput, resumeText: '   ' })).rejects.toMatchObject({
      name: 'AtsError',
      statusCode: 422,
    });
  });
});

describe('extractJsonObject', () => {
  it('parses bare JSON', () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
  });
  it('parses JSON inside code fences', () => {
    expect(extractJsonObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it('returns null for non-JSON', () => {
    expect(extractJsonObject('plain text')).toBeNull();
  });
});
