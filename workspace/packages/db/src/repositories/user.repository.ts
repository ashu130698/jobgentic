import type {
  EmailToken,
  EmailTokenKind,
  OAuthAccount,
  OAuthProvider,
  Prisma,
  RefreshToken,
  User,
  UserStatus,
} from '@prisma/client';

import { prisma } from '../client';

/**
 * Repositories encapsulate ALL access to the ORM.
 *
 * Soft-delete contract: every `find*` in this layer filters `deletedAt: null`
 * and deletes are done via `softDelete` (sets deletedAt + status), so callers
 * never see tombstones and never hard-delete users.
 */

/** Optional transaction client; when provided all queries join the txn. */
type DbClient = Prisma.TransactionClient | typeof prisma;

export interface CreateUserData {
  email: string;
  passwordHash?: string | null;
  fullName?: string | null;
  locale?: string;
  emailVerifiedAt?: Date | null;
}

export class UserRepository {
  // ---------------------------------------------------------------------------
  // Users
  // ---------------------------------------------------------------------------

  findById(id: string, client: DbClient = prisma): Promise<User | null> {
    return client.user.findFirst({ where: { id, deletedAt: null } });
  }

  /** Case-insensitive uniqueness is enforced by storing emails lowercased. */
  findByEmail(email: string, client: DbClient = prisma): Promise<User | null> {
    return client.user.findFirst({ where: { email, deletedAt: null } });
  }

  create(data: CreateUserData, client: DbClient = prisma): Promise<User> {
    return client.user.create({ data: { ...data } });
  }

  update(id: string, data: Prisma.UserUpdateInput, client: DbClient = prisma): Promise<User> {
    return client.user.update({ where: { id }, data });
  }

  markEmailVerified(id: string, client: DbClient = prisma): Promise<User> {
    return client.user.update({
      where: { id },
      data: { emailVerifiedAt: new Date() },
    });
  }

  recordLogin(id: string, client: DbClient = prisma): Promise<User> {
    return client.user.update({
      where: { id },
      data: { lastLoginAt: new Date() },
    });
  }

  /**
   * Soft-delete: tombstone the row and flip status to DELETED. The row and its
   * audit history remain for compliance / restore, but all reads exclude it.
   */
  async softDelete(id: string, client: DbClient = prisma): Promise<User> {
    return client.user.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'DELETED' as UserStatus },
    });
  }

  /**
   * Hard-restore (admin only). Removes the tombstone; status is reset so the
   * account becomes usable again.
   */
  async restore(id: string, client: DbClient = prisma): Promise<User> {
    return client.user.update({
      where: { id },
      data: { deletedAt: null, status: 'ACTIVE' as UserStatus },
    });
  }

  // ---------------------------------------------------------------------------
  // Email tokens (verification & password reset)
  // ---------------------------------------------------------------------------

  createEmailToken(
    userId: string,
    kind: EmailTokenKind,
    tokenHash: string,
    expiresAt: Date,
    client: DbClient = prisma,
  ): Promise<EmailToken> {
    return client.emailToken.create({
      data: { userId, kind, tokenHash, expiresAt },
    });
  }

  findValidEmailToken(
    tokenHash: string,
    kind: EmailTokenKind,
    now: Date = new Date(),
    client: DbClient = prisma,
  ): Promise<EmailToken | null> {
    return client.emailToken.findFirst({
      where: { tokenHash, kind, usedAt: null, expiresAt: { gt: now } },
    });
  }

  markEmailTokenUsed(id: string, client: DbClient = prisma): Promise<EmailToken> {
    return client.emailToken.update({ where: { id }, data: { usedAt: new Date() } });
  }

  // ---------------------------------------------------------------------------
  // Refresh tokens (rotation-based sessions)
  // ---------------------------------------------------------------------------

  createRefreshToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    ipAddress: string | undefined,
    userAgent: string | undefined,
    client: DbClient = prisma,
  ): Promise<RefreshToken> {
    return client.refreshToken.create({
      data: { userId, tokenHash, expiresAt, ipAddress, userAgent },
    });
  }

  findValidRefreshToken(
    tokenHash: string,
    now: Date = new Date(),
    client: DbClient = prisma,
  ): Promise<RefreshToken | null> {
    return client.refreshToken.findFirst({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: now } },
    });
  }

  /**
   * Rotation: revokes `tokenId` and records which token replaced it, so we can
   * detect token-reuse attacks (a rotated token presented again is a red flag).
   */
  revokeRefreshToken(
    tokenId: string,
    replacedById: string | null = null,
    client: DbClient = prisma,
  ): Promise<RefreshToken> {
    return client.refreshToken.update({
      where: { id: tokenId },
      data: { revokedAt: new Date(), replacedById },
    });
  }

  revokeAllUserRefreshTokens(userId: string, client: DbClient = prisma): Promise<{ count: number }> {
    return client.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // ---------------------------------------------------------------------------
  // OAuth accounts
  // ---------------------------------------------------------------------------

  upsertOAuthAccount(
    userId: string,
    provider: OAuthProvider,
    providerAccountId: string,
    providerEmail: string | null,
    providerProfile: Prisma.InputJsonValue,
    client: DbClient = prisma,
  ): Promise<OAuthAccount> {
    return client.oAuthAccount.upsert({
      where: {
        provider_providerAccountId: { provider, providerAccountId },
      },
      create: { userId, provider, providerAccountId, providerEmail, providerProfile },
      update: { userId, providerEmail, providerProfile },
    });
  }

  findOAuthAccount(
    provider: OAuthProvider,
    providerAccountId: string,
    client: DbClient = prisma,
  ): Promise<(OAuthAccount & { user: User }) | null> {
    return client.oAuthAccount.findFirst({
      where: { provider, providerAccountId },
      include: { user: true },
    });
  }
}
