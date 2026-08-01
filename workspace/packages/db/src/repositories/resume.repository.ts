import type { Prisma, Profile, Resume, ResumeParse } from '@prisma/client';

import { prisma } from '../client';

/** Optional transaction client; when provided all queries join the txn. */
type DbClient = Prisma.TransactionClient | typeof prisma;

export interface CreateResumeData {
  profileId: string;
  originalFilename: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: bigint;
  isCurrent?: boolean;
}

/**
 * Repositories encapsulate ALL access to the ORM.
 *
 * Resumes are user-generated content, so the soft-delete contract applies:
 * `find*` filters `deletedAt: null` and removal goes through `softDelete()`.
 * The files themselves live in object storage — the row only references the
 * S3/MinIO key.
 */
export class ResumeRepository {
  create(data: CreateResumeData, client: DbClient = prisma): Promise<Resume> {
    return client.resume.create({ data });
  }

  findById(id: string, profileId: string, client: DbClient = prisma): Promise<Resume | null> {
    return client.resume.findFirst({ where: { id, profileId, deletedAt: null } });
  }

  listByProfile(profileId: string, client: DbClient = prisma): Promise<Resume[]> {
    return client.resume.findMany({ where: { profileId, deletedAt: null }, orderBy: { createdAt: 'desc' } });
  }

  /**
   * Marks one resume as `isCurrent` and clears the flag on the profile's
   * others. When called inside a transaction both statements join the txn,
   * so the pair stays atomic there; last-writer-wins is acceptable otherwise.
   */
  async setCurrent(resumeId: string, profileId: string, client: DbClient = prisma): Promise<Resume> {
    await client.resume.updateMany({ where: { profileId, deletedAt: null }, data: { isCurrent: false } });
    return client.resume.update({ where: { id: resumeId }, data: { isCurrent: true } });
  }

  softDelete(id: string, profileId: string, client: DbClient = prisma): Promise<void> {
    return client.resume
      .updateMany({ where: { id, profileId, deletedAt: null }, data: { deletedAt: new Date() } })
      .then(() => undefined);
  }
}

export interface CreateResumeParseData {
  resumeId: string;
}

export class ResumeParseRepository {
  /** The parse row is created with the resume so every resume has a parse record. */
  createForResume(data: CreateResumeParseData, client: DbClient = prisma): Promise<ResumeParse> {
    return client.resumeParse.create({ data });
  }

  findByResumeId(resumeId: string, client: DbClient = prisma): Promise<ResumeParse | null> {
    return client.resumeParse.findUnique({ where: { resumeId } });
  }

  updateByResumeId(
    resumeId: string,
    data: Prisma.ResumeParseUpdateInput,
    client: DbClient = prisma,
  ): Promise<ResumeParse> {
    return client.resumeParse.update({ where: { resumeId }, data });
  }
}

// ---------------------------------------------------------------------------
// Convenience: resolve the owning profile of a resume in one query.
// ---------------------------------------------------------------------------

export function findProfileForResume(resumeId: string, client: DbClient = prisma): Promise<Profile | null> {
  return client.resume
    .findFirst({ where: { id: resumeId, deletedAt: null } })
    .then((resume) => (resume ? client.profile.findUnique({ where: { id: resume.profileId } }) : null));
}
