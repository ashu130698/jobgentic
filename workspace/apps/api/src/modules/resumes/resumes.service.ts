import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';

import { Inject, Injectable } from '@nestjs/common';
import {
  ProfileRepository,
  ResumeParseRepository,
  ResumeRepository,
  withTransaction,
  type Profile,
} from '@repo/db';
import type { Logger } from '@repo/observability';
import { ResumeParseError, ResumeParser } from '@repo/resume';
import type { AtsMatchResult, ResumeUploadResponse } from '@repo/shared';
import { AppError, ErrorCodes, MAX_RESUME_UPLOAD_BYTES } from '@repo/shared';
import type { StorageProvider } from '@repo/storage';

import { STORAGE } from '../../config/config.module';
import { APP_LOGGER } from '../../config/logging.provider';
import { AtsService } from '../ats/ats.service';

import { toResumeSummary } from './resume.mapper';

/** Uploaded-file shape produced by the multer FileInterceptor. */
export interface UploadedResumeFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface UploadResumeResult {
  resume: ResumeUploadResponse;
  /** True when the file was stored but its text could not be parsed. */
  parseWarned: boolean;
}

/**
 * Resume upload + management. Files go to object storage (never Postgres);
 * the DB row only stores metadata + the storage key. Text extraction happens
 * synchronously so the upload response is immediately useful to the client;
 * failures (password-protected, corrupted) are recorded per-row with a
 * user-friendly message instead of failing the upload.
 */
@Injectable()
export class ResumesService {
  constructor(
    private readonly resumes: ResumeRepository,
    private readonly resumeParses: ResumeParseRepository,
    private readonly profiles: ProfileRepository,
    private readonly parser: ResumeParser,
    private readonly atsService: AtsService,
    @Inject(STORAGE) private readonly storage: StorageProvider,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {}

  async upload(userId: string, file?: UploadedResumeFile): Promise<UploadResumeResult> {
    if (!file?.buffer || file.buffer.length === 0) {
      throw new AppError(ErrorCodes.VALIDATION_FAILED, 'No file was uploaded.', 400);
    }
    if (file.size > MAX_RESUME_UPLOAD_BYTES) {
      throw new AppError(
        ErrorCodes.FILE_TOO_LARGE,
        `Resume must be smaller than ${Math.floor(MAX_RESUME_UPLOAD_BYTES / 1024 / 1024)} MiB.`,
        413,
      );
    }

    const profile = await this.profiles.findByUserId(userId);
    if (!profile) {
      throw new AppError(ErrorCodes.USER_NOT_FOUND, 'User profile not found.', 404);
    }

    const filename = file.originalname.trim();
    const storageKey = this.buildStorageKey(profile, filename);

    // 1) Persist the blob FIRST — it's the source of truth.
    try {
      await this.storage.putObject(storageKey, file.buffer, { mimeType: file.mimetype });
    } catch (error) {
      this.logger.error({ err: error, storageKey }, 'resume upload: storage put failed');
      throw new AppError(
        ErrorCodes.STORAGE_UNAVAILABLE,
        'File storage is temporarily unavailable. Please try again later.',
        502,
      );
    }

    // 2) Record the row + parse record in a single transaction.
    const { resume, parseStatus, parseError } = await withTransaction(async (tx) => {
      const created = await this.resumes.create(
        {
          profileId: profile.id,
          originalFilename: filename,
          storageKey,
          mimeType: file.mimetype,
          sizeBytes: BigInt(file.size),
        },
        tx,
      );
      await this.resumeParses.createForResume({ resumeId: created.id }, tx);
      await this.resumes.setCurrent(created.id, profile.id, tx);

      // 3) Extract text inline; failures are recorded, not fatal.
      try {
        const rawText = await this.parser.parse(file.buffer, file.mimetype);
        await this.resumeParses.updateByResumeId(created.id, { rawText, parseStatus: 'SUCCEEDED' }, tx);
        return { resume: created, parseStatus: 'SUCCEEDED' as const, parseError: null };
      } catch (error) {
        const friendly =
          error instanceof ResumeParseError
            ? error.friendlyMessage
            : 'We could not read this file. Please try a different file.';
        this.logger.warn({ err: error, resumeId: created.id }, 'resume upload: text extraction failed');
        await this.resumeParses.updateByResumeId(
          created.id,
          { parseStatus: 'FAILED', errorMessage: friendly },
          tx,
        );
        return { resume: created, parseStatus: 'FAILED' as const, parseError: friendly };
      }
    });

    return {
      resume: toResumeSummary(resume, parseStatus, parseError),
      parseWarned: parseStatus === 'FAILED',
    };
  }

  async list(userId: string): Promise<ResumeUploadResponse[]> {
    const profile = await this.requireProfile(userId);
    const resumes = await this.resumes.listByProfile(profile.id);
    const parses = await Promise.all(
      resumes.map((r) => this.resumeParses.findByResumeId(r.id)),
    );
    return resumes.map((resume, i) => toResumeSummary(resume, parses[i]?.parseStatus ?? 'PENDING', parses[i]?.errorMessage ?? null));
  }

  async get(userId: string, resumeId: string): Promise<ResumeUploadResponse> {
    const profile = await this.requireProfile(userId);
    const resume = await this.resumes.findById(resumeId, profile.id);
    if (!resume) throw new AppError(ErrorCodes.RESOURCE_NOT_FOUND, 'Resume not found.', 404);
    const parse = await this.resumeParses.findByResumeId(resume.id);
    return toResumeSummary(resume, parse?.parseStatus ?? 'PENDING', parse?.errorMessage ?? null);
  }

  /** Soft-deletes the row and best-effort removes the blob from storage. */
  async remove(userId: string, resumeId: string): Promise<void> {
    const profile = await this.requireProfile(userId);
    const resume = await this.resumes.findById(resumeId, profile.id);
    if (!resume) throw new AppError(ErrorCodes.RESOURCE_NOT_FOUND, 'Resume not found.', 404);

    await this.resumes.softDelete(resume.id, profile.id);
    try {
      await this.storage.deleteObject(resume.storageKey);
    } catch (error) {
      // The row is gone; a leftover blob is cleaned up by GC later.
      this.logger.warn({ err: error, storageKey: resume.storageKey }, 'resume delete: blob removal failed');
    }
  }

  async atsMatch(
    userId: string,
    resumeId: string,
    input: { jobDescription: string; jobTitle?: string },
  ): Promise<AtsMatchResult> {
    const profile = await this.requireProfile(userId);
    const resume = await this.resumes.findById(resumeId, profile.id);
    if (!resume) throw new AppError(ErrorCodes.RESOURCE_NOT_FOUND, 'Resume not found.', 404);

    const parse = await this.resumeParses.findByResumeId(resume.id);
    if (!parse || parse.parseStatus !== 'SUCCEEDED' || !parse.rawText) {
      throw new AppError(
        ErrorCodes.CONFLICT,
        'This resume could not be read. Upload a text-based PDF or DOCX before running an ATS match.',
        422,
      );
    }

    return this.atsService.analyze({
      resumeText: parse.rawText,
      jobDescription: input.jobDescription,
      jobTitle: input.jobTitle,
    });
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  private async requireProfile(userId: string): Promise<Profile> {
    const profile = await this.profiles.findByUserId(userId);
    if (!profile) throw new AppError(ErrorCodes.USER_NOT_FOUND, 'User profile not found.', 404);
    return profile;
  }

  /** Collision-proof key under the profile prefix: resumes/{profileId}/{uuid}{ext}. */
  private buildStorageKey(profile: Profile, filename: string): string {
    const ext = extname(filename).toLowerCase() || '.pdf';
    return `resumes/${profile.id}/${randomUUID()}${ext}`;
  }
}
