/** Shared, typed job payloads. Producers (API) and consumers (worker) agree on these. */

export interface SessionScoringJobPayload {
  sessionId: string;
  aiModel?: string;
}

export interface ResumeParseJobPayload {
  resumeId: string;
  storageKey: string;
}

export interface SttJobPayload {
  sessionQuestionId: string;
  audioUrl: string;
}

export interface EmailJobPayload {
  userId: string;
  channel: string; // template id, e.g. "welcome" | "verify-email" | "password-reset"
  to: string;
  subject: string;
  payload: Record<string, unknown>;
}
