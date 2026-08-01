import { describe, expect, it } from 'vitest';

import { apiEnvSchema, loadApiEnv, loadDbEnv, loadEnv, workerEnvSchema } from './env';

const VALID_API_ENV = {
  NODE_ENV: 'test',
  PORT: '3001',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  WEB_APP_URL: 'https://app.example.com',
  API_URL: 'https://api.example.com',
  JWT_ACCESS_SECRET: 'access-secret',
  JWT_REFRESH_SECRET: 'refresh-secret',
};

describe('apiEnvSchema', () => {
  it('validates a complete environment', () => {
    const result = loadEnv(apiEnvSchema, { env: VALID_API_ENV });
    expect(result.PORT).toBe(3001);
    expect(result.NODE_ENV).toBe('test');
    expect(result.JWT_ISSUER).toBe('ai-interview-copilot');
  });

  it('applies defaults for optional fields', () => {
    const env = loadEnv(apiEnvSchema, { env: { ...VALID_API_ENV } });
    expect(env.CORS_ORIGINS).toEqual([]);
    expect(env.THROTTLE_LIMIT).toBe(60);
    expect(env.OAUTH_GOOGLE_CLIENT_ID).toBe('');
  });

  it('parses comma-separated CORS origins', () => {
    const env = loadEnv(apiEnvSchema, { env: { ...VALID_API_ENV, CORS_ORIGINS: ' https://a.com, https://b.com ' } });
    expect(env.CORS_ORIGINS).toEqual(['https://a.com', 'https://b.com']);
  });

  it('throws a descriptive error when required secrets are missing', () => {
    const { JWT_ACCESS_SECRET: _ignored, ...missing } = VALID_API_ENV;
    expect(() => loadEnv(apiEnvSchema, { env: missing })).toThrowError(/Invalid environment configuration/);
  });

  it('rejects a non-postgres DATABASE_URL', () => {
    expect(() => loadEnv(apiEnvSchema, { env: { ...VALID_API_ENV, DATABASE_URL: 'mysql://localhost/db' } })).toThrow();
  });
});

describe('loadApiEnv / loadDbEnv', () => {
  it('loads and types the API env', () => {
    const env = loadApiEnv({ env: VALID_API_ENV });
    expect(env.JWT_ACCESS_TTL_SECONDS).toBe(900);
  });

  it('loads the DB env', () => {
    const env = loadDbEnv({ env: { DATABASE_URL: 'postgres://localhost/db' } });
    expect(env.DATABASE_URL).toBe('postgres://localhost/db');
  });

  it('validates the worker env', () => {
    const env = loadEnv(workerEnvSchema, {
      env: { DATABASE_URL: 'postgresql://localhost/db', REDIS_URL: 'redis://localhost:6379' },
    });
    expect(env.WORKER_CONCURRENCY).toBe(4);
  });
});
