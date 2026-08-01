import { describe, expect, it, vi } from 'vitest';

import { MockAdapter } from './adapters/mock.adapter';
import { createAiProvider } from './factory';

describe('MockAdapter', () => {
  it('returns a realistic ATS JSON response when the task marker is present', async () => {
    const adapter = new MockAdapter();
    const result = await adapter.generate({
      model: 'any',
      messages: [{ role: 'system', content: '"task":"ats_match"' }, { role: 'user', content: 'resume vs jd' }],
    });

    const parsed = JSON.parse(result.content) as { score: number; missingKeywords: string[] };
    expect(parsed.score).toBeGreaterThanOrEqual(0);
    expect(parsed.score).toBeLessThanOrEqual(100);
    expect(Array.isArray(parsed.missingKeywords)).toBe(true);
    expect(result.provider).toBe('mock');
  });

  it('returns a generic reply for unknown tasks', async () => {
    const adapter = new MockAdapter();
    const result = await adapter.generate({
      model: 'any',
      messages: [{ role: 'user', content: 'hello there' }],
    });

    const parsed = JSON.parse(result.content) as { reply: string };
    expect(parsed.reply).toContain('Mock');
  });

  it('honors a custom handler and delay', async () => {
    const handler = vi.fn(() => '{"custom":true}');
    const adapter = new MockAdapter({ delayMs: 1, handler });

    const result = await adapter.generate({ model: 'm', messages: [{ role: 'user', content: 'x' }] });
    expect(result.content).toBe('{"custom":true}');
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe('createAiProvider', () => {
  it('returns OpenRouter when a key is set (auto)', () => {
    const provider = createAiProvider({ apiKey: 'sk-live' });
    expect(provider.name).toBe('openrouter');
  });

  it('falls back to mock when no key is set (auto)', () => {
    const provider = createAiProvider({ apiKey: '' });
    expect(provider.name).toBe('mock');
  });

  it('returns mock when explicitly requested, even with a key', () => {
    const provider = createAiProvider({ provider: 'mock', apiKey: 'sk-live' });
    expect(provider.name).toBe('mock');
  });

  it('throws when openrouter is forced without a key', () => {
    expect(() => createAiProvider({ provider: 'openrouter', apiKey: '' })).toThrow(/OPENROUTER_API_KEY/);
  });
});
