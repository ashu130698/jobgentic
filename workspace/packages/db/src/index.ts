/**
 * @repo/db
 * =======
 * Data-access layer for the whole monorepo.
 *
 * Exports:
 *   - the Prisma client (singleton) and transaction helper
 *   - all Prisma types (User, Profile, enums, …) for typed services
 *   - repositories — the ONLY code allowed to touch the ORM. Services depend
 *     on repositories, never on Prisma directly, so queries stay debuggable
 *     and swappable.
 */

export * from '@prisma/client';
export { prisma, withTransaction } from './client';
export { UserRepository } from './repositories/user.repository';
export { ProfileRepository } from './repositories/profile.repository';
export { ResumeRepository, ResumeParseRepository, findProfileForResume } from './repositories/resume.repository';
export { InterviewRepository } from './repositories/interview.repository';

// Convenience re-exports for the most commonly used types.
export type { User, Profile, Resume, ResumeParse, RefreshToken, EmailToken, OAuthAccount } from '@prisma/client';
