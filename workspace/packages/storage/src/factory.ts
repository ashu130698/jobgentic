import { MemoryStorageProvider } from './memory.provider';
import { S3StorageProvider, type S3StorageConfig } from './s3.provider';
import type { StorageProvider } from './types';

export interface CreateStorageProviderConfig {
  /** `auto` (default) uses S3 when a bucket is configured, else memory. */
  provider?: 'auto' | 's3' | 'memory';
  nodeEnv?: string;
  bucket?: string;
  region?: string;
  endpoint?: string;
  forcePathStyle?: boolean;
  accessKeyId?: string;
  secretAccessKey?: string;
}

/**
 * Storage factory. Prefers S3/MinIO when configured; falls back to the
 * in-memory provider so local development never breaks on a missing endpoint.
 */
export function createStorageProvider(config: CreateStorageProviderConfig = {}): StorageProvider {
  const mode = config.provider ?? 'auto';
  const bucket = config.bucket?.trim();
  const isProduction = (config.nodeEnv ?? process.env.NODE_ENV) === 'production';

  if (isProduction && (mode === 'memory' || !bucket)) {
    throw new Error('[storage] Production requires S3_BUCKET; in-memory storage is not permitted.');
  }

  if (mode === 'memory') return new MemoryStorageProvider();

  if (mode === 's3' || (bucket && bucket.length > 0)) {
    if (!bucket) {
      throw new Error('[storage] S3 provider requested but no bucket is configured.');
    }
    const s3Config: S3StorageConfig = { bucket };
    if (config.region) s3Config.region = config.region;
    if (config.endpoint) s3Config.endpoint = config.endpoint;
    if (config.forcePathStyle !== undefined) s3Config.forcePathStyle = config.forcePathStyle;
    if (config.accessKeyId) s3Config.accessKeyId = config.accessKeyId;
    if (config.secretAccessKey) s3Config.secretAccessKey = config.secretAccessKey;
    return new S3StorageProvider(s3Config);
  }

  return new MemoryStorageProvider();
}
