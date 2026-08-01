import type { Prisma, Profile } from '@prisma/client';

import { prisma } from '../client';

/** Optional transaction client; when provided all queries join the txn. */
type DbClient = Prisma.TransactionClient | typeof prisma;

export class ProfileRepository {
  create(userId: string, client: DbClient = prisma): Promise<Profile> {
    return client.profile.create({ data: { userId } });
  }

  findByUserId(userId: string, client: DbClient = prisma): Promise<Profile | null> {
    return client.profile.findUnique({ where: { userId } });
  }

  update(userId: string, data: Prisma.ProfileUpdateInput, client: DbClient = prisma): Promise<Profile> {
    return client.profile.update({ where: { userId }, data });
  }
}
