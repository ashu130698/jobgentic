/**
 * @repo/ai
 * ========
 * LLM provider abstraction. Interview/scoring logic talks to the `AiProvider`
 * interface so we can route between OpenRouter, OpenAI, Anthropic, or a local
 * mock without touching business code.
 *
 * - `createAiProvider()` picks the provider (OpenRouter when a key is set,
 *   otherwise a deterministic mock — local dev never breaks).
 * - `OpenRouterAdapter` hits the OpenAI-compatible OpenRouter API via fetch.
 * - `MockAdapter` returns task-aware canned responses for offline development.
 */

export { AiProviderError } from './errors';
export { createAiProvider, type CreateAiProviderConfig } from './factory';
export { OpenRouterAdapter, type OpenRouterAdapterConfig } from './adapters/openrouter.adapter';
export { MockAdapter, type MockAdapterOptions } from './adapters/mock.adapter';
export type {
  AiProvider,
  AiProviderName,
  ChatMessage,
  GenerateRequest,
  GenerateResponse,
} from './types';
export { isJsonResponse } from './types';
export {
  buildInterviewSystemPrompt,
  buildInterviewQuestionPrompt,
  buildEvaluationSystemPrompt,
  buildEvaluationPrompt,
  extractJsonObject,
} from './prompts/interview-prompts';
