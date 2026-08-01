export enum AtsErrorCode {
  PROVIDER_UNAVAILABLE = 'ATS_PROVIDER_UNAVAILABLE',
  INVALID_RESPONSE = 'ATS_INVALID_RESPONSE',
}

/** Domain error for ATS scoring failures, with a client-safe message. */
export class AtsError extends Error {
  readonly code: AtsErrorCode;
  readonly statusCode: number;

  constructor(code: AtsErrorCode, message: string, statusCode = 502) {
    super(message);
    this.name = 'AtsError';
    this.code = code;
    this.statusCode = statusCode;
  }
}
