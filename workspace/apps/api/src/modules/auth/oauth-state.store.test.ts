import { describe, expect, it, vi } from 'vitest';

const { entries } = vi.hoisted(() => ({
  entries: new Map<string, { value: string; expiresAt: number }>(),
}));

vi.mock('@repo/queue', () => ({
  createRedisConnection: () => ({
    ping: vi.fn().mockResolvedValue('PONG'),
    quit: vi.fn().mockResolvedValue('OK'),
    set: vi.fn(async (key: string, value: string, _px: string, ttl: number) => {
      entries.set(key, { value, expiresAt: Date.now() + ttl });
      return 'OK';
    }),
    eval: vi.fn(async (_script: string, _keys: number, key: string) => {
      const entry = entries.get(key);
      entries.delete(key);
      return entry && entry.expiresAt > Date.now() ? entry.value : null;
    }),
  }),
}));

import { OAuthStateStore } from './oauth-state.store';

const env = { REDIS_URL: 'redis://test' } as never;

describe('OAuthStateStore', () => {
  it('makes state single-use', async () => {
    const store = new OAuthStateStore(env);
    const state = await store.create('google');

    await expect(store.consume(state, 'google')).resolves.toBe(true);
    await expect(store.consume(state, 'google')).resolves.toBe(false);
  });

  it('rejects a wrong provider and still consumes state', async () => {
    const store = new OAuthStateStore(env);
    const state = await store.create('google');

    await expect(store.consume(state, 'github')).resolves.toBe(false);
    await expect(store.consume(state, 'google')).resolves.toBe(false);
  });

  it('rejects expired state', async () => {
    vi.spyOn(Date, 'now').mockReturnValueOnce(0).mockReturnValue(5 * 60 * 1000 + 1);
    const store = new OAuthStateStore(env);
    const state = await store.create('google');

    await expect(store.consume(state, 'google')).resolves.toBe(false);
    vi.restoreAllMocks();
  });
});
