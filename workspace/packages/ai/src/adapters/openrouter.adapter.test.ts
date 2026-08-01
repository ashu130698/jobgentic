import { describe, expect, it, vi } from 'vitest';

import { AiProviderError } from '../errors';

import { OpenRouterAdapter } from './openrouter.adapter';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('OpenRouterAdapter', () => {
  it('returns content and usage from a successful completion', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () =>
      jsonResponse({
        choices: [{ message: { content: '{"ok":true}' } }],
        usage: { prompt_tokens: 12, completion_tokens: 3 },
      }),
    );

    const adapter = new OpenRouterAdapter({ apiKey: 'sk-test', fetchFn });
    const result = await adapter.generate({
      model: 'meta-llama/llama-3.3-70b-instruct',
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(result.content).toBe('{"ok":true}');
    expect(result.provider).toBe('openrouter');
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 3 });

    // Authorization header must carry the key; the key must never be logged.
    const init = fetchFn.mock.calls[0]?.[1];
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer sk-test');
  });

  it('throws a typed error with status on non-2xx', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => jsonResponse({ error: 'boom' }, 429));
    const adapter = new OpenRouterAdapter({ apiKey: 'sk-test', fetchFn });

    await expect(adapter.generate({ model: 'm', messages: [] })).rejects.toMatchObject({
      name: 'AiProviderError',
      status: 429,
    });
  });

  it('throws a typed error when the completion is empty', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => jsonResponse({ choices: [{ message: { content: '' } }] }));
    const adapter = new OpenRouterAdapter({ apiKey: 'sk-test', fetchFn });

    await expect(adapter.generate({ model: 'm', messages: [] })).rejects.toBeInstanceOf(AiProviderError);
  });

  it('throws a typed timeout error when the request is aborted', async () => {
    const fetchFn = vi.fn<typeof fetch>(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    const adapter = new OpenRouterAdapter({ apiKey: 'sk-test', fetchFn, timeoutMs: 5 });

    await expect(adapter.generate({ model: 'm', messages: [] })).rejects.toMatchObject({
      name: 'AiProviderError',
      message: expect.stringContaining('timed out'),
    });
  });
});
