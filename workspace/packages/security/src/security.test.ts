import { describe, expect, it } from 'vitest';

import { hashPassword, verifyPassword } from './password';
import { generateToken, hashToken } from './tokens';

describe('password hashing', () => {
  it('hashes and verifies a password round-trip', async () => {
    const hash = await hashPassword('CorrectHorseBatteryStaple1');
    expect(hash).not.toBe('CorrectHorseBatteryStaple1');
    expect(await verifyPassword('CorrectHorseBatteryStaple1', hash)).toBe(true);
    expect(await verifyPassword('wrong-password', hash)).toBe(false);
  });

  it('returns false for a malformed hash instead of throwing', async () => {
    expect(await verifyPassword('whatever', 'not-a-bcrypt-hash')).toBe(false);
  });

  it('produces unique salts', async () => {
    const a = await hashPassword('same-password');
    const b = await hashPassword('same-password');
    expect(a).not.toBe(b);
  });
});

describe('token utilities', () => {
  it('generates hex tokens of the requested length', () => {
    const token = generateToken(32);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });

  it('digests are one-way and deterministic', () => {
    const token = generateToken();
    const digest = hashToken(token);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).not.toBe(token);
    expect(hashToken(token)).toBe(digest);
  });
});
