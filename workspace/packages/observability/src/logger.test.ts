import { Writable } from 'node:stream';

import { afterAll, describe, expect, it } from 'vitest';

import { createLogger } from './index';

const ORIGINAL_NODE_ENV = process.env.NODE_ENV;

afterAll(() => {
  process.env.NODE_ENV = ORIGINAL_NODE_ENV;
});

function capture(): { stream: Writable; getOutput: () => string } {
  let out = '';
  const stream = new Writable({
    write(chunk: Buffer, _enc, cb) {
      out += chunk.toString();
      cb();
    },
  });
  return { stream, getOutput: () => out };
}

describe('createLogger', () => {
  it('redacts sensitive fields from output', async () => {
    process.env.NODE_ENV = 'production';
    const { stream, getOutput } = capture();
    const log = createLogger({ name: 'test', level: 'info', stream });

    log.info({ password: 'hunter2', token: 'super-secret-token', userId: 'u_123' }, 'login');
    await new Promise((resolve) => setTimeout(resolve, 50));

    const out = getOutput();
    expect(out).not.toContain('hunter2');
    expect(out).not.toContain('super-secret-token');
    expect(out).toContain('[REDACTED]');
    expect(out).toContain('u_123');
    expect(out).toContain('"service":"test"');
  });

  it('honors extra custom redact paths', async () => {
    process.env.NODE_ENV = 'production';
    const { stream, getOutput } = capture();
    const log = createLogger({ name: 'test', level: 'info', stream, redact: ['apiKey'] });

    log.info({ apiKey: 'sk-live-123', message: 'hello' });
    await new Promise((resolve) => setTimeout(resolve, 50));

    const out = getOutput();
    expect(out).not.toContain('sk-live-123');
    expect(out).toContain('"message":"hello"');
  });
});
