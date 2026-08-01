import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { ApiEnv } from '@repo/config';
import { ProfileRepository, UserRepository, withTransaction, Prisma } from '@repo/db';
import type { EmailTokenKind, User } from '@repo/db';
import { EmailService } from '@repo/email';
import { hashPassword, hashToken, generateToken, validatePasswordStrength, verifyPassword } from '@repo/security';
import {
  AppError,
  EMAIL_TOKEN_TTL_HOURS,
  ErrorCodes,
  PASSWORD_RESET_TOKEN_TTL_MINUTES,
  type AuthTokens,
  type LoginInput,
  type OAuthProviderSlug,
  type RegisterInput,
  type ResetPasswordInput,
  type UserResponse,
} from '@repo/shared';

import { toUserResponse } from '../../common/mappers/user.mapper';
import type { RequestContext } from '../../common/request-context';
import { ENV } from '../../config/config.module';

import { OAuthService, type OAuthProfile } from './oauth.service';

export interface AuthResponse {
  user: UserResponse;
  tokens: AuthTokens;
}

export interface OAuthInitiateResult {
  url: string;
  state: string;
}

/**
 * AuthService — the application-layer (business logic) for all identity
 * flows. It never touches the ORM directly; every DB interaction goes through
 * repositories, which keeps this layer easy to test and debug.
 *
 * Security decisions implemented here:
 *   - bcrypt password hashing (cost 12)
 *   - refresh-token rotation with SHA-256 digests stored server-side
 *   - single-use email tokens (verification + password reset)
 *   - silent password-reset (no account enumeration)
 *   - OAuth state-parameter validation (CSRF protection)
 */
@Injectable()
export class AuthService {
  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    private readonly users: UserRepository,
    private readonly profiles: ProfileRepository,
    private readonly jwt: JwtService,
    private readonly email: EmailService,
    private readonly oauth: OAuthService,
  ) {}

  // ---------------------------------------------------------------------------
  // Registration
  // ---------------------------------------------------------------------------

  async register(dto: RegisterInput): Promise<{ user: UserResponse }> {
    const policy = validatePasswordStrength(dto.password);
    if (!policy.valid) {
      throw new AppError(ErrorCodes.VALIDATION_FAILED, policy.errors.join(' '), 400);
    }

    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new AppError(ErrorCodes.EMAIL_TAKEN, 'An account with this email already exists.', 409);
    }

    const passwordHash = await hashPassword(dto.password);

    // User + profile must be created atomically.
    const user = await withTransaction(async (tx) => {
      const created = await this.users.create(
        { email: dto.email, passwordHash, fullName: dto.fullName, locale: dto.locale },
        tx,
      );
      await this.profiles.create(created.id, tx);
      return created;
    });

    // Email verification is best-effort (EmailService swallows delivery errors).
    await this.issueEmailToken(user, 'VERIFY_EMAIL');

    return { user: toUserResponse(user) };
  }

  // ---------------------------------------------------------------------------
  // Login / refresh / logout
  // ---------------------------------------------------------------------------

  async login(dto: LoginInput, ctx: RequestContext): Promise<AuthResponse> {
    const user = await this.users.findByEmail(dto.email);

    // Same error for "no such user" and "wrong password" — avoids enumeration.
    if (!user || !user.passwordHash || !(await verifyPassword(dto.password, user.passwordHash))) {
      throw new AppError(ErrorCodes.INVALID_CREDENTIALS, 'Invalid email or password.', 401);
    }

    this.assertAccountUsable(user);

    await this.users.recordLogin(user.id);
    return this.issueTokenPair(user, ctx);
  }

  /** Rotates the refresh token: revokes the presented one and issues a new pair. */
  async refresh(rawToken: string, ctx: RequestContext): Promise<AuthResponse> {
    const stored = await this.users.findValidRefreshToken(hashToken(rawToken));
    if (!stored) {
      throw new AppError(ErrorCodes.REFRESH_TOKEN_INVALID, 'Refresh token is invalid or has expired.', 401);
    }

    const user = await this.users.findById(stored.userId);
    if (!user) {
      throw new AppError(ErrorCodes.REFRESH_TOKEN_INVALID, 'Refresh token is invalid or has expired.', 401);
    }
    this.assertAccountUsable(user);

    const newRawToken = generateToken(48);
    const refreshExpiresAt = new Date(Date.now() + this.env.JWT_REFRESH_TTL_SECONDS * 1000);

    // Rotation must be atomic: revoke the old token AND store the new one, or
    // we risk two live sessions for the same login.
    await withTransaction(async (tx) => {
      const newToken = await this.users.createRefreshToken(
        user.id,
        hashToken(newRawToken),
        refreshExpiresAt,
        ctx.ip,
        ctx.userAgent,
        tx,
      );
      await this.users.revokeRefreshToken(stored.id, newToken.id, tx);
    });

    return this.buildAuthResponse(user, newRawToken);
  }

  async logout(rawToken: string): Promise<{ success: true }> {
    const stored = await this.users.findValidRefreshToken(hashToken(rawToken));
    if (stored) {
      await this.users.revokeRefreshToken(stored.id);
    }
    // Always succeed; logout is idempotent and never reveals token validity.
    return { success: true };
  }

  // ---------------------------------------------------------------------------
  // Email verification
  // ---------------------------------------------------------------------------

  async verifyEmail(rawToken: string): Promise<{ success: true }> {
    const stored = await this.users.findValidEmailToken(hashToken(rawToken), 'VERIFY_EMAIL');
    if (!stored) {
      throw new AppError(ErrorCodes.INVALID_TOKEN, 'Verification link is invalid or has expired.', 400);
    }

    await withTransaction(async (tx) => {
      await this.users.markEmailTokenUsed(stored.id, tx);
      await this.users.markEmailVerified(stored.userId, tx);
    });

    return { success: true };
  }

  // ---------------------------------------------------------------------------
  // Password reset
  // ---------------------------------------------------------------------------

  async requestPasswordReset(email: string): Promise<{ success: true }> {
    const user = await this.users.findByEmail(email);

    // Silently return success whether or not the account exists, to prevent
    // account enumeration via this endpoint.
    if (user) {
      const rawToken = generateToken(32);
      const expiresAt = new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000);
      await this.users.createEmailToken(user.id, 'RESET_PASSWORD', hashToken(rawToken), expiresAt);

      const resetUrl = `${this.env.WEB_APP_URL}/reset-password?token=${rawToken}`;
      await this.email.sendPasswordResetEmail(user.email, {
        fullName: user.fullName ?? 'there',
        resetUrl,
      });
    }

    return { success: true };
  }

  async resetPassword(dto: ResetPasswordInput): Promise<{ success: true }> {
    const policy = validatePasswordStrength(dto.password);
    if (!policy.valid) {
      throw new AppError(ErrorCodes.VALIDATION_FAILED, policy.errors.join(' '), 400);
    }

    const stored = await this.users.findValidEmailToken(hashToken(dto.token), 'RESET_PASSWORD');
    if (!stored) {
      throw new AppError(ErrorCodes.INVALID_TOKEN, 'Reset link is invalid or has expired.', 400);
    }

    const newPasswordHash = await hashPassword(dto.password);
    await withTransaction(async (tx) => {
      await this.users.update(stored.userId, { passwordHash: newPasswordHash }, tx);
      await this.users.markEmailTokenUsed(stored.id, tx);
      // After a reset, kill every existing session (refresh-token revocation).
      await this.users.revokeAllUserRefreshTokens(stored.userId, tx);
    });

    return { success: true };
  }

  // ---------------------------------------------------------------------------
  // OAuth
  // ---------------------------------------------------------------------------

  async initiateOAuth(provider: OAuthProviderSlug): Promise<OAuthInitiateResult> {
    const config = this.oauth.getProviderConfig(provider);
    const state = await this.oauth.createState(provider);
    return { url: config.buildAuthUrl(state), state };
  }

  async handleOAuthCallback(
    provider: OAuthProviderSlug,
    code: string,
    state: string,
    ctx: RequestContext,
    browserState: string | undefined,
  ): Promise<AuthResponse> {
    // 1) Validate the state parameter (CSRF / login-redirect attack prevention).
    const stateValid = await this.oauth.verifyState(state, provider, browserState);
    if (!stateValid) {
      throw new AppError(ErrorCodes.INVALID_TOKEN, 'OAuth state is invalid or has expired.', 400);
    }

    // 2) Exchange the authorization code for an access token, then fetch the profile.
    const profile = await this.oauth.exchangeCode(provider, code);

    // 3) Link or create the local user.
    const user = await this.findOrCreateOAuthUser(provider, profile);

    await this.users.recordLogin(user.id);
    return this.issueTokenPair(user, ctx);
  }

  private async findOrCreateOAuthUser(provider: OAuthProviderSlug, profile: OAuthProfile): Promise<User> {
    const providerName = this.oauth.providerEnum(provider);

    // Existing linked account -> log in.
    const existingAccount = await this.users.findOAuthAccount(providerName, profile.id);
    if (existingAccount) {
      return existingAccount.user;
    }

    // An account with the same email already exists -> link the provider.
    const email = profile.email;
    if (email) {
      const byEmail = await this.users.findByEmail(email);
      if (byEmail) {
        await this.users.upsertOAuthAccount(byEmail.id, providerName, profile.id, email, profile.raw as Prisma.InputJsonValue);
        return byEmail;
      }
    }

    // Brand-new identity -> create user + profile + link, atomically.
    if (!email) {
      throw new AppError(
        ErrorCodes.INVALID_CREDENTIALS,
        `${this.oauth.label(provider)} did not return an email address. Please use email/password sign-up.`,
        400,
      );
    }

    return withTransaction(async (tx) => {
      const created = await this.users.create(
        {
          email,
          fullName: profile.name,
          // OAuth providers already verified the email.
          emailVerifiedAt: new Date(),
        },
        tx,
      );
      await this.profiles.create(created.id, tx);
      await this.users.upsertOAuthAccount(created.id, providerName, profile.id, email, profile.raw as Prisma.InputJsonValue, tx);
      return created;
    });
  }

  // ---------------------------------------------------------------------------
  // Token issuance & helpers
  // ---------------------------------------------------------------------------

  private async issueTokenPair(user: User, ctx: RequestContext): Promise<AuthResponse> {
    const rawRefreshToken = generateToken(48);
    const refreshExpiresAt = new Date(Date.now() + this.env.JWT_REFRESH_TTL_SECONDS * 1000);
    await this.users.createRefreshToken(
      user.id,
      hashToken(rawRefreshToken),
      refreshExpiresAt,
      ctx.ip,
      ctx.userAgent,
    );
    return this.buildAuthResponse(user, rawRefreshToken);
  }

  private async buildAuthResponse(user: User, rawRefreshToken: string): Promise<AuthResponse> {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    const tokens: AuthTokens = {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: this.env.JWT_ACCESS_TTL_SECONDS,
      tokenType: 'Bearer',
    };

    return { user: toUserResponse(user), tokens };
  }

  private async issueEmailToken(user: User, kind: EmailTokenKind): Promise<void> {
    const rawToken = generateToken(32);
    const expiresAt = new Date(Date.now() + EMAIL_TOKEN_TTL_HOURS * 60 * 60 * 1000);
    await this.users.createEmailToken(user.id, kind, hashToken(rawToken), expiresAt);

    if (kind === 'VERIFY_EMAIL') {
      const verifyUrl = `${this.env.WEB_APP_URL}/verify-email?token=${rawToken}`;
      await this.email.sendVerificationEmail(user.email, {
        fullName: user.fullName ?? 'there',
        verificationUrl: verifyUrl,
      });
    }
  }

  private assertAccountUsable(user: User): void {
    if (user.status === 'SUSPENDED' || user.status === 'DELETED') {
      throw new AppError(ErrorCodes.ACCOUNT_DISABLED, 'This account is disabled.', 403);
    }
    if (!user.emailVerifiedAt) {
      throw new AppError(ErrorCodes.EMAIL_NOT_VERIFIED, 'Please verify your email address first.', 403);
    }
  }
}
