import Redis from 'ioredis';

/**
 * Creates a standard ioredis connection from REDIS_URL for non-BullMQ use
 * cases such as OAuth state, caching, and rate limiting.
 */
export function createRedisConnection(url: string): Redis {
  return new Redis(url, {
    lazyConnect: false,
  });
}

/**
 * Creates an ioredis connection configured for BullMQ. BullMQ requires
 * `maxRetriesPerRequest: null`; plain Redis clients must not inherit it.
 */
export function createBullMqConnection(url: string): Redis {
  return new Redis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: false,
  });
}

export interface RedisConfig {
  url: string;
}

export function redisConfigFromEnv(env: Record<string, string | undefined>): RedisConfig {
  const url = env.REDIS_URL;
  if (!url) {
    throw new Error('[queue] REDIS_URL is required');
  }
  return { url };
}
