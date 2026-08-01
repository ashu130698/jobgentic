/**
 * @repo/storage
 * =============
 * Object-storage adapter contract (S3-compatible). Blobs — resume PDFs,
 * answer audio, report artifacts — live in object storage, never in Postgres.
 *
 * - `createStorageProvider()` picks S3/MinIO when configured, otherwise a
 *   non-durable in-memory provider (tests + offline local dev).
 * - `S3StorageProvider` works against AWS S3, MinIO, Cloudflare R2, etc.
 */

export type { PutObjectOptions, SignedUrlOperation, StorageProvider } from './types';
export { createStorageProvider, type CreateStorageProviderConfig } from './factory';
export { S3StorageProvider, type S3StorageConfig } from './s3.provider';
export { MemoryStorageProvider } from './memory.provider';
