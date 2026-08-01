import { createHash, randomBytes } from 'node:crypto';

/**
 * Generates a cryptographically secure random token (hex).
 * Used for refresh tokens, email-verification tokens, and password-reset tokens.
 */
export function generateToken(byteLength = 32): string {
  return randomBytes(byteLength).toString('hex');
}

/**
 * One-way hashes a token for storage.
 *
 * We never persist raw tokens — only this SHA-256 digest. If the database is
 * ever compromised, stolen digests cannot be replayed.
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
