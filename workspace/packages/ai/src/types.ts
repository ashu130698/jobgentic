export type AiProviderName = 'openai' | 'anthropic' | 'openrouter' | 'mock';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GenerateRequest {
  provider?: AiProviderName;
  model: string;
  messages: ChatMessage[];
  /** Max output tokens. Hard cap enforced by callers for cost governance. */
  maxTokens?: number;
  temperature?: number;
  responseFormat?: 'text' | 'json';
}

export interface GenerateResponse {
  provider: AiProviderName;
  model: string;
  content: string;
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}

export interface AiProvider {
  readonly name: AiProviderName;
  generate(request: GenerateRequest): Promise<GenerateResponse>;
}

/** Best-effort check that a completion is parseable JSON. */
export function isJsonResponse(content: string): boolean {
  try {
    JSON.parse(content);
    return true;
  } catch {
    return false;
  }
}
