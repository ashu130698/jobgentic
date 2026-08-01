import bcrypt from 'bcryptjs';

/**
 * Cost factor for bcrypt. 12 is the current recommended default: it takes
 * roughly 100-250ms per hash on modern hardware, which is fast enough for UX
 * while being prohibitively expensive to brute-force.
 */
const BCRYPT_COST = 12;

/** Hashes a plaintext password. Never store the plaintext. */
export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

/**
 * Constant-time comparison of a plaintext candidate against a stored hash.
 * Returns `false` for malformed hashes instead of throwing.
 */
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(plain, hash);
  } catch {
    return false;
  }
}
