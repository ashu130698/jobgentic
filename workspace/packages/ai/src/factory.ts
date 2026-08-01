import { MockAdapter, type MockAdapterOptions } from './adapters/mock.adapter';
import { OpenRouterAdapter, type OpenRouterAdapterConfig } from './adapters/openrouter.adapter';
import type { AiProvider } from './types';

export interface CreateAiProviderConfig {
  /**
   * `auto` (default) uses OpenRouter when an API key is set, otherwise falls
   * back to the mock so local development never breaks.
   */
  provider?: 'auto' | 'openrouter' | 'mock';
  apiKey?: string;
  nodeEnv?: string;
  openRouter?: Partial<OpenRouterAdapterConfig>;
  mock?: MockAdapterOptions;
}

/**
 * Provider factory. The ONLY place that decides which provider a caller gets,
 * so services stay provider-agnostic and trivially testable with a mock.
 */
export function createAiProvider(config: CreateAiProviderConfig = {}): AiProvider {
  const mode = config.provider ?? 'auto';
  const apiKey = config.apiKey?.trim();
  const isProduction = (config.nodeEnv ?? process.env.NODE_ENV) === 'production';

  if (isProduction && (mode === 'mock' || !apiKey)) {
    throw new Error('[ai] Production requires OPENROUTER_API_KEY; mock AI is not permitted.');
  }

  if (mode === 'mock') return new MockAdapter(config.mock);

  if (mode === 'openrouter' || apiKey) {
    if (!apiKey) {
      // Explicit openrouter mode without a key is a programming error.
      throw new Error('[ai] OpenRouter provider requested but no OPENROUTER_API_KEY is configured.');
    }
    return new OpenRouterAdapter({ apiKey, ...config.openRouter });
  }

  return new MockAdapter(config.mock);
}
