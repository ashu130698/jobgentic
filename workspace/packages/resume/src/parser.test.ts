import { describe, expect, it } from 'vitest';

import { ResumeParseError, ResumeParseErrorCode } from './errors';
import { classifyPdfError, ResumeParser, RESUME_MIME_TYPES } from './parser';

describe('ResumeParser', () => {
  const parser = new ResumeParser();

  it('rejects unsupported file types', async () => {
    await expect(parser.parse(Buffer.from('x'), 'text/plain')).rejects.toMatchObject({
      name: 'ResumeParseError',
      code: ResumeParseErrorCode.UNSUPPORTED_TYPE,
      friendlyMessage: expect.stringContaining('PDF or DOCX'),
    });
  });

  it('turns a corrupted PDF into a friendly error', async () => {
    await expect(parser.parse(Buffer.from('garbage not a pdf'), RESUME_MIME_TYPES.pdf)).rejects.toMatchObject({
      name: 'ResumeParseError',
      code: ResumeParseErrorCode.CORRUPTED_FILE,
      friendlyMessage: expect.stringContaining('corrupted'),
    });
  });

  it('turns a corrupted DOCX into a friendly error', async () => {
    await expect(parser.parse(Buffer.from('not a docx zip'), RESUME_MIME_TYPES.docx)).rejects.toMatchObject({
      name: 'ResumeParseError',
      code: ResumeParseErrorCode.CORRUPTED_FILE,
    });
  });

  it('always surfaces typed ResumeParseError (never raw parser errors)', async () => {
    const errors = await Promise.allSettled([
      parser.parse(Buffer.from('garbage'), RESUME_MIME_TYPES.pdf),
      parser.parse(Buffer.from('garbage'), RESUME_MIME_TYPES.docx),
      parser.parse(Buffer.from('garbage'), 'image/png'),
    ]);
    for (const result of errors) {
      expect(result.status).toBe('rejected');
      if (result.status === 'rejected') {
        expect(result.reason).toBeInstanceOf(ResumeParseError);
      }
    }
  });
});

describe('classifyPdfError', () => {
  it('maps password/encryption errors to PASSWORD_PROTECTED', () => {
    expect(classifyPdfError(new Error('Invalid PDF: PasswordRequiredError'))).toBe(
      ResumeParseErrorCode.PASSWORD_PROTECTED,
    );
    expect(classifyPdfError(new Error('document is encrypted'))).toBe(ResumeParseErrorCode.PASSWORD_PROTECTED);
  });

  it('maps structural errors to CORRUPTED_FILE', () => {
    expect(classifyPdfError(new Error('Invalid PDF structure'))).toBe(ResumeParseErrorCode.CORRUPTED_FILE);
    expect(classifyPdfError(new Error('bad XRef entry'))).toBe(ResumeParseErrorCode.CORRUPTED_FILE);
  });
});
