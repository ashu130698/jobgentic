import { describe, expect, it } from 'vitest';

import { loginSchema, registerSchema, resetPasswordSchema, verifyEmailSchema } from './auth.schema';

describe('registerSchema', () => {
  it('accepts a valid registration payload', () => {
    const result = registerSchema.safeParse({
      email: '  Jane.Doe@Example.com ',
      password: 'CorrectHorseBatteryStaple1',
      fullName: '  Jane Doe ',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('jane.doe@example.com');
      expect(result.data.fullName).toBe('Jane Doe');
      expect(result.data.locale).toBe('en');
    }
  });

  it('rejects an invalid email', () => {
    expect(registerSchema.safeParse({ email: 'not-an-email', password: 'Abcdef1!', fullName: 'Jane' }).success).toBe(
      false,
    );
  });

  it('rejects a too-short password', () => {
    expect(registerSchema.safeParse({ email: 'jane@example.com', password: 'short', fullName: 'Jane' }).success).toBe(
      false,
    );
  });

  it('rejects a blank full name', () => {
    expect(
      registerSchema.safeParse({ email: 'jane@example.com', password: 'Abcdef1!', fullName: '  ' }).success,
    ).toBe(false);
  });
});

describe('loginSchema', () => {
  it('normalizes email and requires a password', () => {
    const ok = loginSchema.safeParse({ email: '  A@B.com ', password: 'x' });
    expect(ok.success).toBe(true);
    const missing = loginSchema.safeParse({ email: 'a@b.com' });
    expect(missing.success).toBe(false);
  });
});

describe('token schemas', () => {
  it('requires long-enough tokens for verify/reset', () => {
    const short = 'x'.repeat(16);
    expect(verifyEmailSchema.safeParse({ token: short }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: short, password: 'Abcdef1!' }).success).toBe(false);
    const long = 'x'.repeat(64);
    expect(verifyEmailSchema.safeParse({ token: long }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ token: long, password: 'Abcdef1!' }).success).toBe(true);
  });
});
