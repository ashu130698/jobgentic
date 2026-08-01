import { describe, expect, it } from 'vitest';

import { createStorageProvider } from './factory';
import { MemoryStorageProvider } from './memory.provider';

describe('MemoryStorageProvider', () => {
  it('round-trips put/get and reports missing keys', async () => {
    const storage = new MemoryStorageProvider();
    await storage.putObject('a/b.pdf', Buffer.from('resume'), { mimeType: 'application/pdf' });

    const body = await storage.getObject('a/b.pdf');
    expect(body.toString()).toBe('resume');

    await expect(storage.getObject('missing')).rejects.toThrow(/not found/);
  });

  it('deletes objects', async () => {
    const storage = new MemoryStorageProvider();
    await storage.putObject('k', Buffer.from('x'), { mimeType: 'text/plain' });
    await storage.deleteObject('k');
    await expect(storage.getObject('k')).rejects.toThrow();
  });

  it('returns stable synthetic presigned URLs', async () => {
    const storage = new MemoryStorageProvider();
    expect(await storage.getSignedUrl('k', 'read', 60)).toBe('memory://k?op=read&expires=60');
  });
});

describe('createStorageProvider', () => {
  it('selects S3 when a bucket is configured', () => {
    const storage = createStorageProvider({ bucket: 'bkt', endpoint: 'http://localhost:9000' });
    expect(storage.name).toBe('s3');
  });

  it('falls back to memory when no bucket is configured', () => {
    const storage = createStorageProvider({});
    expect(storage.name).toBe('memory');
  });

  it('throws when S3 is forced without a bucket', () => {
    expect(() => createStorageProvider({ provider: 's3' })).toThrow(/bucket/);
  });
});
