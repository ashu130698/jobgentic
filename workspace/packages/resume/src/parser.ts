import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';

import { ResumeParseError, ResumeParseErrorCode } from './errors';

export const RESUME_MIME_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
} as const;

export const ALLOWED_RESUME_MIME_TYPES: ReadonlySet<string> = new Set(Object.values(RESUME_MIME_TYPES));

const MAX_PARSED_CHARS = 100_000; // generous cap for a resume; guards pathological inputs

/**
 * Classifies a raw PDF-parser error into a friendly code. Kept pure/exported
 * so edge cases (password-protected, corrupted) are unit-testable without
 * fixture files.
 */
export function classifyPdfError(error: unknown): ResumeParseErrorCode {
  const message = error instanceof Error ? error.message : String(error);
  // pdf.js raises PasswordRequiredError / messages containing "password" or
  // "encrypted" for locked documents.
  if (/password|encrypted/i.test(message)) {
    return ResumeParseErrorCode.PASSWORD_PROTECTED;
  }
  return ResumeParseErrorCode.CORRUPTED_FILE;
}

/**
 * Extracts plain text from a PDF or DOCX resume.
 *
 * Edge cases are converted to typed `ResumeParseError`s with user-friendly
 * messages instead of leaking parser internals:
 *   - password-protected PDF → PASSWORD_PROTECTED
 *   - truncated/garbage bytes  → CORRUPTED_FILE
 *   - scanned/empty document   → NO_EXTRACTABLE_TEXT
 *   - unsupported mime type    → UNSUPPORTED_TYPE
 */
export class ResumeParser {
  async parse(buffer: Buffer, mimeType: string): Promise<string> {
    switch (mimeType) {
      case RESUME_MIME_TYPES.pdf:
        return this.parsePdf(buffer);
      case RESUME_MIME_TYPES.docx:
        return this.parseDocx(buffer);
      default:
        throw new ResumeParseError(ResumeParseErrorCode.UNSUPPORTED_TYPE, { mimeType });
    }
  }

  private async parsePdf(buffer: Buffer): Promise<string> {
    try {
      const data = await pdfParse(buffer);
      return this.requireText(data.text ?? '');
    } catch (error) {
      if (error instanceof ResumeParseError) throw error;
      throw new ResumeParseError(classifyPdfError(error), error);
    }
  }

  private async parseDocx(buffer: Buffer): Promise<string> {
    try {
      const { value } = await mammoth.extractRawText({ buffer });
      return this.requireText(value);
    } catch (error) {
      if (error instanceof ResumeParseError) throw error;
      // DOCX is a zip archive; mammoth fails loudly on non-zip input.
      throw new ResumeParseError(ResumeParseErrorCode.CORRUPTED_FILE, error);
    }
  }

  private requireText(text: string): string {
    const trimmed = text.trim();
    if (!trimmed) {
      throw new ResumeParseError(ResumeParseErrorCode.NO_EXTRACTABLE_TEXT);
    }
    return trimmed.slice(0, MAX_PARSED_CHARS);
  }
}
