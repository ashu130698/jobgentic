import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ResumeParser, ResumeParseError } from '@repo/resume';
import type { ResumeParseJobPayload } from '@repo/queue';
import { prisma } from '@repo/db';
import type { Logger } from '@repo/observability';
import { createStorageProvider } from '@repo/storage';
import type { StorageProvider } from '@repo/storage';
import type { Job } from 'bullmq';

import { WORKER_ENV, WORKER_LOGGER } from '../config/worker.config';

/**
 * Resume parsing processor.
 *
 * Downloads the resume file from object storage, extracts text
 * using @repo/resume, and persists the result in the database.
 */
export function resumeParseProcessor(logger: Logger) {
  return async (job: Job<ResumeParseJobPayload>): Promise<{ ok: true }> => {
    const { resumeId, storageKey } = job.data;
    logger.info({ jobId: job.id, resumeId, storageKey }, '[resume-parse] job received');

    let storage: StorageProvider;
    try {
      storage = createStorageProvider({
        provider: 'auto',
        nodeEnv: process.env.NODE_ENV,
        bucket: process.env.S3_BUCKET,
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION,
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
        forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      });
    } catch (err) {
      logger.error({ err, resumeId }, '[resume-parse] failed to create storage provider');
      await prisma.resumeParse.update({
        where: { resumeId },
        data: { parseStatus: 'FAILED', errorMessage: 'Storage provider initialization failed.' },
      });
      return { ok: true };
    }

    let buffer: Buffer;
    try {
      buffer = await storage.getObject(storageKey);
    } catch (err) {
      logger.error({ err, resumeId, storageKey }, '[resume-parse] failed to fetch object');
      await prisma.resumeParse.update({
        where: { resumeId },
        data: { parseStatus: 'FAILED', errorMessage: 'Failed to fetch resume file from storage.' },
      });
      return { ok: true };
    }

    let rawText: string;
    let parseStatus: 'SUCCEEDED' | 'FAILED' = 'SUCCEEDED';
    let errorMessage: string | null = null;

    try {
      const parser = new ResumeParser();
      rawText = await parser.parse(buffer, job.data.mimeType ?? 'application/pdf');
    } catch (err) {
      parseStatus = 'FAILED';
      if (err instanceof ResumeParseError) {
        errorMessage = err.friendlyMessage;
      } else {
        errorMessage = 'An unexpected error occurred during parsing.';
      }
      logger.warn({ err, resumeId }, '[resume-parse] parsing failed');
    }

    await prisma.resumeParse.update({
      where: { resumeId },
      data: { rawText, parseStatus, errorMessage },
    });

    logger.info({ jobId: job.id, resumeId, parseStatus }, '[resume-parse] job completed');
    return { ok: true };
  };
}