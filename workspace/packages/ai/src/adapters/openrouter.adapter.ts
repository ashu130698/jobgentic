import { AiProviderError } from '../errors';
import type { AiProvider, GenerateRequest, GenerateResponse } from '../types';

export interface OpenRouterAdapterConfig {
  /** OpenRouter API key. Never log this. */
  apiKey: string;
  /** Override the API base URL (defaults to OpenRouter's v1 endpoint). */
  baseUrl?: string;
  /** Request timeout in ms (default 30s). */
  timeoutMs?: number;
  /** Injectable fetch for tests; defaults to the global fetch. */
  fetchFn?: typeof fetch;
}

const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1';
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_TOKENS = 2048;

/**
 * OpenRouter adapter (OpenAI-compatible `chat/completions` API).
 *
 * OpenRouter exposes one endpoint for ~hundreds of models; free-tier models
 * (e.g. `meta-llama/llama-3.3-70b-instruct`) keep local dev at zero cost.
 *
 * Notes:
 * - We intentionally do NOT pass `response_format: {type: "json_object"}`:
 *   many OpenRouter models don't support it and it would hard-fail. JSON is
 *   requested via the system prompt and callers parse defensively.
 * - The `HTTP-Referer`/`X-Title` headers are omitted; they only improve
 *   OpenRouter's dashboard attribution, not correctness.
 */
export class OpenRouterAdapter implements AiProvider {
  readonly name = 'openrouter' as const;

  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;

  constructor(private readonly config: OpenRouterAdapterConfig) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.fetchFn = config.fetchFn ?? fetch;
  }

  async generate(request: GenerateRequest): Promise<GenerateResponse> {
    const maxTokens = request.maxTokens ?? DEFAULT_MAX_TOKENS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const res = await this.fetchFn(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: request.model,
          messages: request.messages,
          max_tokens: maxTokens,
          temperature: request.temperature,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new AiProviderError(
          `OpenRouter request failed (${res.status}): ${detail.slice(0, 300)}`,
          res.status,
        );
      }

      const payload = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };

      const content = payload.choices?.[0]?.message?.content;
      if (typeof content !== 'string' || content.length === 0) {
        throw new AiProviderError('OpenRouter returned an empty completion.', null);
      }

      return {
        provider: 'openrouter',
        model: request.model,
        content,
        usage: {
          inputTokens: payload.usage?.prompt_tokens ?? 0,
          outputTokens: payload.usage?.completion_tokens ?? 0,
        },
      };
    } catch (error) {
      if (error instanceof AiProviderError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AiProviderError(`OpenRouter request timed out after ${this.timeoutMs}ms.`, null);
      }
      throw new AiProviderError(
        `OpenRouter request failed: ${error instanceof Error ? error.message : 'unknown error'}`,
        null,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
