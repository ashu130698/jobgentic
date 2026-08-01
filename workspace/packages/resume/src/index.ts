/**
 * @repo/resume
 * ============
 * Resume parsing — extract plain text from PDF and DOCX resumes with friendly
 * handling of corrupted, password-protected, and scan-only files.
 *
 * The worker's resume-parse processor and the API upload flow share this
 * package so parsing behaviour is identical everywhere.
 */

export { ResumeParseError, ResumeParseErrorCode } from './errors';
export { ResumeParser, classifyPdfError, ALLOWED_RESUME_MIME_TYPES, RESUME_MIME_TYPES } from './parser';
