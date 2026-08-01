/**
 * @repo/config
 * ============
 * Single source of truth for environment configuration.
 *
 * Every process (API, worker, web, Prisma CLI) validates its environment
 * through a Zod schema at boot. This gives us:
 *   - fail-fast startup when a required variable is missing
 *   - a fully typed `env` object (no `process.env.X` casts anywhere else)
 *   - secret redaction in logs (never log the raw env object)
 */

export * from './env';
export * from './dotenv';
