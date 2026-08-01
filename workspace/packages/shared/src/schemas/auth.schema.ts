import { z } from 'zod';

import {
  MAX_EMAIL_LENGTH,
  MAX_FULL_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  OAuthProviderSlugs,
} from '../constants';

/** Normalized email: trimmed + lowercased so uniqueness is case-insensitive. */
export const emailSchema = z.string().trim().toLowerCase().email().max(MAX_EMAIL_LENGTH);

export const passwordSchema = z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH);

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z.string().trim().min(2).max(MAX_FULL_NAME_LENGTH),
  locale: z.string().trim().min(2).max(10).optional().default('en'),
});

export type RegisterInput = z.infer<typeof registerSchema>;

// ---------------------------------------------------------------------------
// Login / refresh / logout
// ---------------------------------------------------------------------------

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(32).max(512),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const logoutSchema = z.object({
  refreshToken: z.string().min(32).max(512),
});

export type LogoutInput = z.infer<typeof logoutSchema>;

// ---------------------------------------------------------------------------
// Email verification & password reset
// ---------------------------------------------------------------------------

export const verifyEmailSchema = z.object({
  token: z.string().min(32).max(512),
});

export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const requestPasswordResetSchema = z.object({
  email: emailSchema,
});

export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(32).max(512),
  password: passwordSchema,
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

// ---------------------------------------------------------------------------
// OAuth
// ---------------------------------------------------------------------------

export const oauthProviderSchema = z.enum(OAuthProviderSlugs);

export const oauthInitiateSchema = z.object({
  provider: oauthProviderSchema,
});

export const oauthCallbackSchema = z.object({
  provider: oauthProviderSchema,
  code: z.string().min(1).max(2048),
  state: z.string().min(1).max(4096),
});

// ---------------------------------------------------------------------------
// Auth responses (typed contracts shared with the web client)
// ---------------------------------------------------------------------------

export const authTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number().int().positive(),
  tokenType: z.literal('Bearer'),
});

export type AuthTokens = z.infer<typeof authTokensSchema>;

export const userResponseSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  fullName: z.string().nullable(),
  role: z.string(),
  locale: z.string(),
  emailVerifiedAt: z.string().nullable(),
  status: z.string(),
  createdAt: z.string(),
});

export type UserResponse = z.infer<typeof userResponseSchema>;
