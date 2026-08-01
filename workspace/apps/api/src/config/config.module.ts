import { Global, Module } from '@nestjs/common';
import { createAiProvider, type AiProvider } from '@repo/ai';
import { loadApiEnv, type ApiEnv } from '@repo/config';
import { createStorageProvider, type StorageProvider } from '@repo/storage';

import { APP_LOGGER, appLoggerProvider } from './logging.provider';

/** DI token for the validated API environment object. */
export const ENV = Symbol('ENV');

/** DI token for the LLM provider (OpenRouter or mock, chosen by env). */
export const AI_PROVIDER = Symbol('AI_PROVIDER');

/** DI token for the object-storage provider (S3/MinIO or in-memory). */
export const STORAGE = Symbol('STORAGE');

/**
 * @Global config module: exposes the typed, validated environment (`ENV`), the
 * shared pino logger (`APP_LOGGER`), the LLM provider (`AI_PROVIDER`), and the
 * object storage provider (`STORAGE`) to every module without re-importing.
 */
@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: (): ApiEnv => loadApiEnv() },
    { provide: APP_LOGGER, useFactory: () => appLoggerProvider() },
    {
      // Falls back to the deterministic mock when OPENROUTER_API_KEY is unset,
      // so local development and tests never need a live provider.
      provide: AI_PROVIDER,
      inject: [ENV],
      useFactory: (env: ApiEnv): AiProvider =>
        createAiProvider({ apiKey: env.OPENROUTER_API_KEY, nodeEnv: env.NODE_ENV, provider: 'auto' }),
    },
    {
      // Falls back to non-durable in-memory storage when no S3 bucket is
      // configured (tests + offline local dev).
      provide: STORAGE,
      inject: [ENV],
      useFactory: (env: ApiEnv): StorageProvider =>
        createStorageProvider({
          provider: 'auto',
          nodeEnv: env.NODE_ENV,
          bucket: env.S3_BUCKET,
          endpoint: env.S3_ENDPOINT,
          region: env.S3_REGION,
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
          forcePathStyle: env.S3_FORCE_PATH_STYLE,
        }),
    },
  ],
  exports: [ENV, APP_LOGGER, AI_PROVIDER, STORAGE],
})
export class ConfigModule {}
