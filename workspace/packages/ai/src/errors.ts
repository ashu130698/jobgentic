/**
 * Typed error thrown by AI providers on transport/API failures.
 * Carries an optional HTTP status so callers can decide how to surface it.
 */
export class AiProviderError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'AiProviderError';
    this.status = status;
  }
}
