import { MIN_PASSWORD_LENGTH } from '@repo/shared';

export interface PasswordPolicyResult {
  valid: boolean;
  /** Human-readable reasons why the password was rejected (empty when valid). */
  errors: string[];
}

/**
 * Enforces the password strength policy. Kept in one place so the API,
 * worker, and future admin tooling all agree on the rules.
 *
 * Rules:
 *   - at least `MIN_PASSWORD_LENGTH` characters (>= 8)
 *   - at most 128 characters (keeps bcrypt/bcryptjs within its 72-byte
 *     input limit and prevents trivial DoS via huge payloads)
 *   - at least one lowercase letter, one uppercase letter, and one digit
 */
export function validatePasswordStrength(password: string): PasswordPolicyResult {
  const errors: string[] = [];

  if (password.length < MIN_PASSWORD_LENGTH) {
    errors.push(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }
  if (password.length > 128) {
    errors.push('Password must be at most 128 characters long.');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter.');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter.');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number.');
  }

  return { valid: errors.length === 0, errors };
}
