import { z } from 'zod';

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

const url = z.string().trim().url();

const secret = z.string().trim().min(1, 'Secret must not be empty');

const dbUrlSchema = z
  .string()
  .trim()
  .refine((v) => v.startsWith('postgresql://') || v.startsWith('postgres://'), {
    message: 'DATABASE_URL must be a valid postgres:// connection string',
  });

const redisUrlSchema = z
  .string()
  .trim()
  .refine((v) => v.startsWith('redis://') || v.startsWith('rediss://'), {
    message: 'REDIS_URL must be a valid redis:// connection string',
  });

const ttlSeconds = z.coerce.number().int().positive();

const nodeEnvSchema = z.enum(['development', 'test', 'production']).default('development');

/** Boolean that tolerates "true"/"false"/"1"/"0"/"" (for env strings). */
const boolFromString = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0']), z.string()])
  .transform((v) => {
    if (typeof v === 'boolean') return v;
    return !['false', '0', ''].includes(v.toLowerCase());
  });

// ---------------------------------------------------------------------------
// API service environment
// ---------------------------------------------------------------------------

export const apiEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema,
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: dbUrlSchema,
  REDIS_URL: redisUrlSchema,
  WEB_APP_URL: url,
  API_URL: url,

  // Comma-separated list of extra CORS origins (optional).
  CORS_ORIGINS: z
    .string()
    .trim()
    .optional()
    .default('')
    .transform((v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : [])),

  JWT_ACCESS_SECRET: secret,
  JWT_REFRESH_SECRET: secret,
  JWT_ISSUER: z.string().trim().default('ai-interview-copilot'),
  JWT_AUDIENCE: z.string().trim().default('ai-interview-copilot-api'),
  JWT_ACCESS_TTL_SECONDS: ttlSeconds.default(900),
  JWT_REFRESH_TTL_SECONDS: ttlSeconds.default(2592000),

  // OAuth (Google) — optional, disables Google login when absent.
  OAUTH_GOOGLE_CLIENT_ID: z.string().trim().optional().default(''),
  OAUTH_GOOGLE_CLIENT_SECRET: secret.default('').optional(),
  OAUTH_GOOGLE_REDIRECT_URI: z.string().trim().optional().default(''),

  // OAuth (GitHub) — optional, disables GitHub login when absent.
  OAUTH_GITHUB_CLIENT_ID: z.string().trim().optional().default(''),
  OAUTH_GITHUB_CLIENT_SECRET: secret.default('').optional(),
  OAUTH_GITHUB_REDIRECT_URI: z.string().trim().optional().default(''),

  // Email
  RESEND_API_KEY: z.string().trim().optional().default(''),
  EMAIL_FROM: z
    .string()
    .trim()
    .default('AI Interview Copilot <no-reply@ai-interview-copilot.app>'),

  // Rate limiting defaults (global, per-IP)
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(60),

  // AI (OpenRouter). When OPENROUTER_API_KEY is unset, the AI factory falls
  // back to a deterministic mock so local development never breaks.
  OPENROUTER_API_KEY: z.string().trim().default(''),
  OPENROUTER_MODEL: z.string().trim().default('meta-llama/llama-3.3-70b-instruct'),

  // Object storage (S3/MinIO). Falls back to in-memory storage when no
  // bucket is configured (tests + offline local dev).
  S3_ENDPOINT: z.string().trim().default(''),
  S3_REGION: z.string().trim().default('us-east-1'),
  S3_BUCKET: z.string().trim().default(''),
  S3_ACCESS_KEY_ID: z.string().trim().default(''),
  S3_SECRET_ACCESS_KEY: z.string().trim().default(''),
  S3_FORCE_PATH_STYLE: boolFromString.default(true),

  // Resume upload limits
  MAX_RESUME_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024), // 10 MiB
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

// ---------------------------------------------------------------------------
// Worker service environment
// ---------------------------------------------------------------------------

export const workerEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema,
  DATABASE_URL: dbUrlSchema,
  REDIS_URL: redisUrlSchema,
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(4),
  OPENROUTER_API_KEY: z.string().trim().default(''),
  OPENROUTER_MODEL: z.string().trim().default('meta-llama/llama-3.3-70b-instruct'),
});

export type WorkerEnv = z.infer<typeof workerEnvSchema>;

// ---------------------------------------------------------------------------
// Database CLI environment (Prisma)
// ---------------------------------------------------------------------------

export const dbEnvSchema = z.object({
  DATABASE_URL: dbUrlSchema,
});

export type DbEnv = z.infer<typeof dbEnvSchema>;

// ---------------------------------------------------------------------------
// Loader
// ---------------------------------------------------------------------------

export interface LoadEnvOptions {
  /** Override the process.env source (useful for tests). */
  env?: NodeJS.ProcessEnv;
}

/**
 * Validates `process.env` against the provided Zod schema and returns a fully
 * typed env object. Throws a descriptive error at boot on any violation so we
 * fail fast instead of half-running with bad config.
 */
export function loadEnv<T extends z.ZodType>(schema: T, options: LoadEnvOptions = {}): z.infer<T> {
  const source = options.env ?? process.env;
  const result = schema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`[config] Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}

export function loadApiEnv(options?: LoadEnvOptions): ApiEnv {
  return loadEnv(apiEnvSchema, options);
}

export function loadWorkerEnv(options?: LoadEnvOptions): WorkerEnv {
  return loadEnv(workerEnvSchema, options);
}

export function loadDbEnv(options?: LoadEnvOptions): DbEnv {
  return loadEnv(dbEnvSchema, options);
}
