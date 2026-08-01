export enum ResumeParseErrorCode {
  UNSUPPORTED_TYPE = 'UNSUPPORTED_TYPE',
  CORRUPTED_FILE = 'CORRUPTED_FILE',
  PASSWORD_PROTECTED = 'PASSWORD_PROTECTED',
  NO_EXTRACTABLE_TEXT = 'NO_EXTRACTABLE_TEXT',
  PARSE_FAILED = 'PARSE_FAILED',
}

const FRIENDLY_MESSAGES: Record<ResumeParseErrorCode, string> = {
  [ResumeParseErrorCode.UNSUPPORTED_TYPE]:
    'Unsupported file type. Please upload a PDF or DOCX resume.',
  [ResumeParseErrorCode.CORRUPTED_FILE]:
    'This file appears to be corrupted or unreadable. Try re-exporting it as PDF or DOCX.',
  [ResumeParseErrorCode.PASSWORD_PROTECTED]:
    'This PDF is password-protected. Remove the password and upload it again.',
  [ResumeParseErrorCode.NO_EXTRACTABLE_TEXT]:
    'No text could be extracted from this file. It may be a scanned image — upload a text-based PDF or DOCX.',
  [ResumeParseErrorCode.PARSE_FAILED]:
    "We couldn't read this file. Please try a different file.",
};

/**
 * Typed resume-parse error. `code` lets callers branch (e.g. surface a
 * friendly message) while `friendlyMessage` is already user-safe.
 */
export class ResumeParseError extends Error {
  readonly code: ResumeParseErrorCode;
  readonly friendlyMessage: string;
  readonly cause?: unknown;

  constructor(code: ResumeParseErrorCode, cause?: unknown) {
    super(FRIENDLY_MESSAGES[code]);
    this.name = 'ResumeParseError';
    this.code = code;
    this.friendlyMessage = FRIENDLY_MESSAGES[code];
    this.cause = cause;
  }
}
