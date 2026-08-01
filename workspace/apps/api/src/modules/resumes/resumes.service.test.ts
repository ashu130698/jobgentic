import type { Profile, Resume } from '@repo/db';
import type { Logger } from '@repo/observability';
import { ResumeParseError, ResumeParseErrorCode } from '@repo/resume';
import type { AtsMatchResult } from '@repo/shared';
import { ErrorCodes, MAX_RESUME_UPLOAD_BYTES } from '@repo/shared';
import type { StorageProvider } from '@repo/storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AtsError, AtsErrorCode } from '../ats/ats.errors';

import { ResumesService, type UploadedResumeFile } from './resumes.service';

vi.mock('@repo/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@repo/db')>();
  return {
    ...actual,
    // Run the work callback directly with a no-op transaction client so unit
    // tests never touch a real database.
    withTransaction: async (work: (tx: unknown) => Promise<unknown>) => work({}),
  };
});

const profile = { id: 'p1', userId: 'u1' } as Profile;

const resumeRow = {
  id: 'r1',
  profileId: 'p1',
  originalFilename: 'resume.pdf',
  storageKey: 'resumes/p1/abc.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1234n,
  isCurrent: true,
  createdAt: new Date('2026-08-01T00:00:00Z'),
} as unknown as Resume;

const file: UploadedResumeFile = {
  originalname: 'resume.pdf',
  mimetype: 'application/pdf',
  size: 1234,
  buffer: Buffer.from('fake pdf bytes'),
};

const atsResult: AtsMatchResult = {
  score: 72,
  summary: 'Good fit.',
  dimensions: [],
  matchedKeywords: ['typescript'],
  missingKeywords: ['docker'],
  strengths: [],
  gaps: [],
  suggestions: [],
};

describe('ResumesService', () => {
  let resumesRepo: Record<string, ReturnType<typeof vi.fn>>;
  let parsesRepo: Record<string, ReturnType<typeof vi.fn>>;
  let profilesRepo: Record<string, ReturnType<typeof vi.fn>>;
  let parser: { parse: ReturnType<typeof vi.fn> };
  let atsService: { analyze: ReturnType<typeof vi.fn> };
  let storage: Record<string, ReturnType<typeof vi.fn>>;
  let service: ResumesService;

  beforeEach(() => {
    resumesRepo = {
      create: vi.fn().mockResolvedValue(resumeRow),
      findById: vi.fn().mockResolvedValue(resumeRow),
      listByProfile: vi.fn().mockResolvedValue([resumeRow]),
      setCurrent: vi.fn().mockResolvedValue(undefined),
      softDelete: vi.fn().mockResolvedValue(undefined),
    };
    parsesRepo = {
      createForResume: vi.fn().mockResolvedValue({}),
      findByResumeId: vi.fn().mockResolvedValue({ parseStatus: 'SUCCEEDED', errorMessage: null, rawText: 'extracted resume text' }),
      updateByResumeId: vi.fn().mockResolvedValue({}),
    };
    profilesRepo = { findByUserId: vi.fn().mockResolvedValue(profile) };
    parser = { parse: vi.fn().mockResolvedValue('extracted resume text') };
    atsService = { analyze: vi.fn().mockResolvedValue(atsResult) };
    storage = {
      putObject: vi.fn().mockResolvedValue({ key: 'resumes/p1/abc.pdf' }),
      getObject: vi.fn(),
      deleteObject: vi.fn().mockResolvedValue(undefined),
      getSignedUrl: vi.fn(),
    };

    service = new ResumesService(
      resumesRepo as never,
      parsesRepo as never,
      profilesRepo as never,
      parser as never,
      atsService as never,
      storage as unknown as StorageProvider,
      { warn: vi.fn(), error: vi.fn(), info: vi.fn() } as unknown as Logger,
    );
  });

  describe('upload', () => {
    it('stores the file, records the row, parses text, and marks it current', async () => {
      const result = await service.upload('u1', file);

      expect(storage.putObject).toHaveBeenCalledWith(
        expect.stringMatching(/^resumes\/p1\/.+\.pdf$/),
        file.buffer,
        { mimeType: 'application/pdf' },
      );
      expect(resumesRepo.create).toHaveBeenCalled();
      expect(parsesRepo.updateByResumeId).toHaveBeenCalledWith(
        'r1',
        expect.objectContaining({ parseStatus: 'SUCCEEDED', rawText: 'extracted resume text' }),
        expect.anything(),
      );
      expect(result.parseWarned).toBe(false);
      expect(result.resume.parseStatus).toBe('SUCCEEDED');
      expect(result.resume.sizeBytes).toBe(1234);
    });

    it('records a friendly parse error (password-protected PDF) without failing the upload', async () => {
      parser.parse.mockRejectedValue(new ResumeParseError(ResumeParseErrorCode.PASSWORD_PROTECTED));

      const result = await service.upload('u1', file);

      expect(result.parseWarned).toBe(true);
      expect(result.resume.parseStatus).toBe('FAILED');
      expect(result.resume.parseError).toMatch(/password-protected/i);
      // The blob is still stored even when parsing fails.
      expect(storage.putObject).toHaveBeenCalledTimes(1);
    });

    it('maps storage failures to a 502', async () => {
      storage.putObject.mockRejectedValue(new Error('minio down'));

      await expect(service.upload('u1', file)).rejects.toMatchObject({
        name: 'AppError',
        code: ErrorCodes.STORAGE_UNAVAILABLE,
        statusCode: 502,
      });
    });

    it('rejects a missing file', async () => {
      await expect(service.upload('u1', undefined)).rejects.toMatchObject({
        code: ErrorCodes.VALIDATION_FAILED,
        statusCode: 400,
      });
    });

    it('rejects an oversized file', async () => {
      const big = { ...file, size: MAX_RESUME_UPLOAD_BYTES + 1 };
      await expect(service.upload('u1', big)).rejects.toMatchObject({
        code: ErrorCodes.FILE_TOO_LARGE,
        statusCode: 413,
      });
    });
  });

  describe('list / get', () => {
    it('lists resumes with their parse status', async () => {
      const list = await service.list('u1');
      expect(list).toHaveLength(1);
      expect(list[0]).toMatchObject({ id: 'r1', parseStatus: 'SUCCEEDED', sizeBytes: 1234 });
    });

    it('returns 404 for a resume owned by someone else', async () => {
      resumesRepo.findById.mockResolvedValue(null);
      await expect(service.get('u1', 'r-other')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('remove', () => {
    it('soft-deletes the row and best-effort removes the blob', async () => {
      await service.remove('u1', 'r1');
      expect(resumesRepo.softDelete).toHaveBeenCalledWith('r1', 'p1');
      expect(storage.deleteObject).toHaveBeenCalledWith('resumes/p1/abc.pdf');
    });

    it('returns 404 when the resume does not exist', async () => {
      resumesRepo.findById.mockResolvedValue(null);
      await expect(service.remove('u1', 'r1')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('atsMatch', () => {
    it('analyzes the stored parsed text', async () => {
      const result = await service.atsMatch('u1', 'r1', { jobDescription: 'Need a senior TS engineer with Docker and Kubernetes.' });

      expect(atsService.analyze).toHaveBeenCalledWith(
        expect.objectContaining({ resumeText: 'extracted resume text' }),
      );
      expect(result.score).toBe(72);
    });

    it('returns 422 when the resume could not be parsed', async () => {
      parsesRepo.findByResumeId.mockResolvedValue({ parseStatus: 'FAILED', errorMessage: 'password protected' });

      await expect(
        service.atsMatch('u1', 'r1', { jobDescription: 'Need a senior TS engineer with Docker and Kubernetes.' }),
      ).rejects.toMatchObject({ name: 'AppError', statusCode: 422 });
    });

    it('propagates ATS provider errors', async () => {
      atsService.analyze.mockRejectedValue(
        new AtsError(AtsErrorCode.PROVIDER_UNAVAILABLE, 'down', 502),
      );

      await expect(
        service.atsMatch('u1', 'r1', { jobDescription: 'Need a senior TS engineer with Docker and Kubernetes.' }),
      ).rejects.toBeInstanceOf(AtsError);
    });
  });
});
