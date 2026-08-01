import type { PutObjectOptions, SignedUrlOperation, StorageProvider } from './types';

interface StoredBlob {
  body: Buffer;
  mimeType: string;
  createdAt: number;
}

/**
 * In-memory storage used in tests and as a last-resort local fallback when no
 * S3/MinIO endpoint is configured. Data is NOT durable — never use in prod.
 */
export class MemoryStorageProvider implements StorageProvider {
  readonly name = 'memory';

  private readonly store = new Map<string, StoredBlob>();

  async putObject(key: string, body: Buffer, options: PutObjectOptions): Promise<{ key: string }> {
    this.store.set(key, { body, mimeType: options.mimeType, createdAt: Date.now() });
    return { key };
  }

  async getObject(key: string): Promise<Buffer> {
    const blob = this.store.get(key);
    if (!blob) throw new Error(`[storage] Object not found: ${key}`);
    return blob.body;
  }

  async deleteObject(key: string): Promise<void> {
    this.store.delete(key);
  }

  /** Synthetic URL so callers get a stable, testable value. */
  async getSignedUrl(key: string, operation: SignedUrlOperation, expiresInSeconds: number): Promise<string> {
    return `memory://${key}?op=${operation}&expires=${expiresInSeconds}`;
  }
}
