import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

import type { PutObjectOptions, SignedUrlOperation, StorageProvider } from './types';

export interface S3StorageConfig {
  bucket: string;
  region?: string;
  /** e.g. `http://localhost:9000` for MinIO. Omit for AWS. */
  endpoint?: string;
  /** MinIO requires path-style addressing (forcePathStyle: true). */
  forcePathStyle?: boolean;
  accessKeyId?: string;
  secretAccessKey?: string;
  /** Injectable client for tests. */
  client?: S3Client;
}

/** Builds an S3 client config, skipping undefined AWS client options. */
function buildClientConfig(config: S3StorageConfig): S3ClientConfig {
  const s3Config: S3ClientConfig = {
    region: config.region ?? 'us-east-1',
    forcePathStyle: config.forcePathStyle ?? true,
  };
  if (config.endpoint) s3Config.endpoint = config.endpoint;
  if (config.accessKeyId && config.secretAccessKey) {
    s3Config.credentials = { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey };
  }
  return s3Config;
}

/**
 * S3-compatible storage (AWS S3, MinIO, R2, …). Blobs are stored under a
 * caller-chosen key in a single bucket; the bucket is assumed to be private
 * and access is via presigned URLs.
 */
export class S3StorageProvider implements StorageProvider {
  readonly name = 's3';

  private readonly client: S3Client;

  constructor(private readonly config: S3StorageConfig) {
    this.client = config.client ?? new S3Client(buildClientConfig(config));
  }

  async putObject(key: string, body: Buffer, options: PutObjectOptions): Promise<{ key: string }> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        Body: body,
        ContentType: options.mimeType,
      }),
    );
    return { key };
  }

  async getObject(key: string): Promise<Buffer> {
    const response = await this.client.send(new GetObjectCommand({ Bucket: this.config.bucket, Key: key }));
    if (!response.Body) {
      throw new Error(`[storage] Empty body for object: ${key}`);
    }
    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.config.bucket, Key: key }));
  }

  async getSignedUrl(key: string, operation: SignedUrlOperation, expiresInSeconds: number): Promise<string> {
    const command =
      operation === 'write'
        ? new PutObjectCommand({ Bucket: this.config.bucket, Key: key })
        : new GetObjectCommand({ Bucket: this.config.bucket, Key: key });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }
}
