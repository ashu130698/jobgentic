export type SignedUrlOperation = 'read' | 'write';

export interface PutObjectOptions {
  mimeType: string;
}

/**
 * Object-storage contract. Blobs — resume PDFs, answer audio, report
 * artifacts — live in object storage, never in Postgres.
 */
export interface StorageProvider {
  readonly name: string;
  putObject(key: string, body: Buffer, options: PutObjectOptions): Promise<{ key: string }>;
  getObject(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
  /** Presigned URL for direct client upload/download. */
  getSignedUrl(key: string, operation: SignedUrlOperation, expiresInSeconds: number): Promise<string>;
}
