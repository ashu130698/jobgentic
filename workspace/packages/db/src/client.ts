import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Singleton PrismaClient.
 *
 * In development we reuse the same instance across hot reloads (otherwise
 * every HMR cycle leaks a new DB connection pool and exhausts Postgres
 * connections). In production we create exactly one instance per process.
 */
declare global {
  // eslint-disable-next-line no-var
  var __copilotPrisma: PrismaClient | undefined;
}

const isProd = process.env.NODE_ENV === 'production';

export const prisma: PrismaClient =
  global.__copilotPrisma ??
  new PrismaClient({
    // Errors only in production to keep logs quiet; warn + error in dev.
    log: isProd ? ['error'] : ['warn', 'error'],
  });

if (!isProd) {
  global.__copilotPrisma = prisma;
}

/**
 * Runs a callback inside a database transaction.
 *
 * Every multi-write service operation (e.g. register -> user + profile) must
 * use this so a partial failure rolls back atomically. Repositories accept an
 * optional `tx` parameter and will use it when provided.
 */
export async function withTransaction<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(fn);
}
