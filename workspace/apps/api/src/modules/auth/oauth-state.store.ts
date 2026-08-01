import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { ApiEnv } from '@repo/config';
import { createRedisConnection } from '@repo/queue';
import type { OAuthProviderSlug } from '@repo/shared';

import { ENV } from '../../config/config.module';

export const OAUTH_STATE_COOKIE = 'oauth_state';
export const OAUTH_STATE_TTL_MS = 5 * 60 * 1000;

@Injectable()
export class OAuthStateStore implements OnModuleInit, OnModuleDestroy {
  private readonly redis: ReturnType<typeof createRedisConnection>;

  constructor(@Inject(ENV) private readonly env: ApiEnv) {
    this.redis = createRedisConnection(env.REDIS_URL);
  }

  async onModuleInit(): Promise<void> {
    await this.redis.ping();
  }

  async create(provider: OAuthProviderSlug): Promise<string> {
    const state = randomBytes(32).toString('base64url');
    const result = await this.redis.set(this.key(state), provider, 'PX', OAUTH_STATE_TTL_MS, 'NX');
    if (result !== 'OK') {
      throw new Error('[oauth] Failed to persist OAuth state.');
    }
    return state;
  }

  /** Atomically reads and deletes state, making callbacks single-use. */
  async consume(state: string, provider: OAuthProviderSlug): Promise<boolean> {
    const storedProvider = await this.redis.eval(
      'local value = redis.call("GET", KEYS[1]); redis.call("DEL", KEYS[1]); return value;',
      1,
      this.key(state),
    );
    return storedProvider === provider;
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }

  private key(state: string): string {
    return `oauth:state:${createHash('sha256').update(state).digest('hex')}`;
  }
}

export function statesEqual(left: string | undefined, right: string): boolean {
  if (!left || left.length !== right.length) return false;
  return timingSafeEqual(Buffer.from(left), Buffer.from(right));
}
