/**
 * String-literal unions mirroring the PostgreSQL enums defined in
 * packages/db/prisma/schema.prisma.
 *
 * Keeping these in @repo/shared (instead of importing from @prisma/client)
 * means the web client can type against them without a DB dependency.
 */

export type UserRole = 'USER' | 'ADMIN' | 'SUPPORT';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'DELETED';
export type ExperienceLevel = 'ENTRY' | 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD';
export type OAuthProvider = 'GOOGLE' | 'GITHUB';
export type OAuthProviderSlug = 'google' | 'github';

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type SessionStatus = 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED';
export type SessionMode = 'TEXT' | 'VOICE' | 'MIXED';

export type SubscriptionStatus =
  | 'TRIALING'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELED'
  | 'EXPIRED'
  | 'UNPAID';

export type PlanInterval = 'MONTHLY' | 'YEARLY' | 'ONCE';
export type InvoiceStatus = 'DRAFT' | 'OPEN' | 'PAID' | 'VOID' | 'UNCOLLECTIBLE';
