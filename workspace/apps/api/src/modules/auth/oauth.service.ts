import { Inject, Injectable } from '@nestjs/common';
import type { ApiEnv } from '@repo/config';
import type { OAuthProvider } from '@repo/db';
import { AppError, ErrorCodes, type OAuthProviderSlug } from '@repo/shared';

import { ENV } from '../../config/config.module';

import { OAuthStateStore, statesEqual } from './oauth-state.store';

export interface OAuthProfile {
  /** Provider-side stable identifier (e.g. Google `sub`, GitHub numeric id). */
  id: string;
  email: string | null;
  name: string | null;
  /** Raw provider payload, persisted for future use. */
  raw: Record<string, unknown>;
}

export interface ProviderConfig {
  slug: OAuthProviderSlug;
  label: string;
  isConfigured: boolean;
  buildAuthUrl(state: string): string;
}

const GOOGLE_SCOPE = 'openid email profile';
const GITHUB_SCOPE = 'read:user user:email';

interface TokenResponse {
  access_token: string;
  token_type: string;
  scope?: string;
}

/**
 * OAuthService implements the authorization-code flow for Google and GitHub
 * using plain `fetch` — no extra passport strategies to maintain. Every step
 * is explicit and therefore easy to debug:
 *
 *   1. initiateOAuth  -> one-time Redis state + authorize URL
 *   2. callback       -> consume state, exchange code for token, fetch profile
 */
@Injectable()
export class OAuthService {
  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    private readonly stateStore: OAuthStateStore,
  ) {}

  getProviderConfig(slug: OAuthProviderSlug): ProviderConfig {
    switch (slug) {
      case 'google':
        return {
          slug,
          label: 'Google',
          isConfigured: this.env.OAUTH_GOOGLE_CLIENT_ID.length > 0,
          buildAuthUrl: (state) => this.buildGoogleAuthUrl(state),
        };
      case 'github':
        return {
          slug,
          label: 'GitHub',
          isConfigured: this.env.OAUTH_GITHUB_CLIENT_ID.length > 0,
          buildAuthUrl: (state) => this.buildGithubAuthUrl(state),
        };
    }
  }

  label(slug: OAuthProviderSlug): string {
    return this.getProviderConfig(slug).label;
  }

  providerEnum(slug: OAuthProviderSlug): OAuthProvider {
    return slug === 'google' ? 'GOOGLE' : 'GITHUB';
  }

  // ---------------------------------------------------------------------------
  // State parameter (CSRF protection)
  // ---------------------------------------------------------------------------

  /** Creates a random, Redis-backed, one-time state value. */
  createState(slug: OAuthProviderSlug): Promise<string> {
    return this.stateStore.create(slug);
  }

  /** Requires one-time Redis state and the initiating browser's cookie. */
  async verifyState(state: string, slug: OAuthProviderSlug, browserState: string | undefined): Promise<boolean> {
    const isStoredStateValid = await this.stateStore.consume(state, slug);
    return isStoredStateValid && statesEqual(browserState, state);
  }

  // ---------------------------------------------------------------------------
  // Authorize URLs
  // ---------------------------------------------------------------------------

  private buildGoogleAuthUrl(state: string): string {
    const { clientId, redirectUri } = this.assertGoogleConfigured();
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: GOOGLE_SCOPE,
      state,
      access_type: 'online',
      prompt: 'consent',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  private buildGithubAuthUrl(state: string): string {
    const { clientId, redirectUri } = this.assertGithubConfigured();
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: GITHUB_SCOPE,
      state,
    });
    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  // ---------------------------------------------------------------------------
  // Code exchange + profile fetch
  // ---------------------------------------------------------------------------

  async exchangeCode(slug: OAuthProviderSlug, code: string): Promise<OAuthProfile> {
    switch (slug) {
      case 'google':
        return this.exchangeGoogleCode(code);
      case 'github':
        return this.exchangeGithubCode(code);
    }
  }

  private async exchangeGoogleCode(code: string): Promise<OAuthProfile> {
    const { clientId, clientSecret, redirectUri } = this.assertGoogleConfigured();

    const token = await this.postToken('https://oauth2.googleapis.com/token', {
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });

    const userInfo = await this.fetchJson<{
      sub: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    }>('https://openidconnect.googleapis.com/v1/userinfo', token.access_token);

    if (!userInfo.sub) {
      throw new AppError(ErrorCodes.INVALID_CREDENTIALS, 'Google login failed: missing profile identifier.', 502);
    }

    return {
      id: userInfo.sub,
      email: userInfo.email && userInfo.email_verified ? userInfo.email : null,
      name: userInfo.name ?? null,
      raw: userInfo as unknown as Record<string, unknown>,
    };
  }

  private async exchangeGithubCode(code: string): Promise<OAuthProfile> {
    const { clientId, clientSecret, redirectUri } = this.assertGithubConfigured();

    const token = await this.postToken('https://github.com/login/oauth/access_token', {
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
    });

    const userInfo = await this.fetchJson<{
      id: number;
      login: string;
      name?: string;
      email?: string | null;
    }>('https://api.github.com/user', token.access_token, {
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    });

    // GitHub only returns a public email; if missing, fetch the primary one
    // via the /user/emails endpoint (we request the `user:email` scope).
    let email: string | null = userInfo.email ?? null;
    if (!email) {
      const emails = await this.fetchJson<
        Array<{ email: string; primary: boolean; verified: boolean }>
      >('https://api.github.com/user/emails', token.access_token, {
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      });
      const primary = emails.find((e) => e.primary && e.verified);
      email = primary?.email ?? null;
    }

    return {
      id: String(userInfo.id),
      email,
      name: userInfo.name ?? userInfo.login,
      raw: userInfo as unknown as Record<string, unknown>,
    };
  }

  // ---------------------------------------------------------------------------
  // HTTP helpers
  // ---------------------------------------------------------------------------

  private async postToken(url: string, body: Record<string, string>): Promise<TokenResponse> {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new AppError(
        ErrorCodes.INVALID_CREDENTIALS,
        `OAuth token exchange failed (${res.status}): ${text.slice(0, 200)}`,
        502,
      );
    }
    return (await res.json()) as TokenResponse;
  }

  private async fetchJson<T>(url: string, accessToken: string, extraHeaders: Record<string, string> = {}): Promise<T> {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, ...extraHeaders },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new AppError(
        ErrorCodes.INVALID_CREDENTIALS,
        `OAuth profile fetch failed (${res.status}): ${text.slice(0, 200)}`,
        502,
      );
    }
    return (await res.json()) as T;
  }

  // ---------------------------------------------------------------------------
  // Config guards
  // ---------------------------------------------------------------------------

  private assertGoogleConfigured(): { clientId: string; clientSecret: string; redirectUri: string } {
    if (
      !this.env.OAUTH_GOOGLE_CLIENT_ID ||
      !this.env.OAUTH_GOOGLE_CLIENT_SECRET ||
      !this.env.OAUTH_GOOGLE_REDIRECT_URI
    ) {
      throw new AppError(ErrorCodes.INTERNAL_ERROR, 'Google OAuth is not configured.', 503);
    }
    return {
      clientId: this.env.OAUTH_GOOGLE_CLIENT_ID,
      clientSecret: this.env.OAUTH_GOOGLE_CLIENT_SECRET,
      redirectUri: this.env.OAUTH_GOOGLE_REDIRECT_URI,
    };
  }

  private assertGithubConfigured(): { clientId: string; clientSecret: string; redirectUri: string } {
    if (
      !this.env.OAUTH_GITHUB_CLIENT_ID ||
      !this.env.OAUTH_GITHUB_CLIENT_SECRET ||
      !this.env.OAUTH_GITHUB_REDIRECT_URI
    ) {
      throw new AppError(ErrorCodes.INTERNAL_ERROR, 'GitHub OAuth is not configured.', 503);
    }
    return {
      clientId: this.env.OAUTH_GITHUB_CLIENT_ID,
      clientSecret: this.env.OAUTH_GITHUB_CLIENT_SECRET,
      redirectUri: this.env.OAUTH_GITHUB_REDIRECT_URI,
    };
  }
}
