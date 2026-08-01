import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { ApiEnv } from '@repo/config';
import type {
  LoginInput,
  LogoutInput,
  OAuthProviderSlug,
  RefreshTokenInput,
  RegisterInput,
  ResetPasswordInput,
  RequestPasswordResetInput,
  VerifyEmailInput,
} from '@repo/shared';
import {
  loginSchema,
  logoutSchema,
  oauthCallbackSchema,
  oauthProviderSchema,
  refreshTokenSchema,
  registerSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@repo/shared';
import type { Request, Response } from 'express';

import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { extractRequestContext } from '../../common/request-context';
import { ENV } from '../../config/config.module';

import { AuthService } from './auth.service';
import { OAUTH_STATE_COOKIE, OAUTH_STATE_TTL_MS } from './oauth-state.store';

/**
 * Authentication endpoints.
 *
 * Abuse protection: every public auth endpoint carries a stricter per-IP
 * throttle than the global default (see @Throttle below) so brute-force and
 * credential-stuffing attempts are blocked early.
 */
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Inject(ENV) private readonly env: ApiEnv,
  ) {}

  @Post('register')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new account (email + password).' })
  register(@Body(new ZodValidationPipe(registerSchema)) dto: RegisterInput) {
    return this.authService.register(dto);
  }

  @Post('login')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange email + password for a token pair.' })
  login(@Body(new ZodValidationPipe(loginSchema)) dto: LoginInput, @Req() req: Request) {
    return this.authService.login(dto, extractRequestContext(req));
  }

  @Post('refresh')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate a refresh token and issue a new token pair.' })
  refresh(@Body(new ZodValidationPipe(refreshTokenSchema)) dto: RefreshTokenInput, @Req() req: Request) {
    return this.authService.refresh(dto.refreshToken, extractRequestContext(req));
  }

  @Post('logout')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke the provided refresh token.' })
  logout(@Body(new ZodValidationPipe(logoutSchema)) dto: LogoutInput) {
    return this.authService.logout(dto.refreshToken);
  }

  @Post('verify-email')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify the email address using the emailed token.' })
  verifyEmail(@Body(new ZodValidationPipe(verifyEmailSchema)) dto: VerifyEmailInput) {
    return this.authService.verifyEmail(dto.token);
  }

  @Post('request-password-reset')
  @Public()
  @Throttle({ default: { limit: 3, ttl: 600_000 } }) // 3 per 10 minutes per IP
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send a password-reset link (does not reveal account existence).' })
  requestPasswordReset(@Body(new ZodValidationPipe(requestPasswordResetSchema)) dto: RequestPasswordResetInput) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Post('reset-password')
  @Public()
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set a new password using the reset token.' })
  resetPassword(@Body(new ZodValidationPipe(resetPasswordSchema)) dto: ResetPasswordInput) {
    return this.authService.resetPassword(dto);
  }

  // ---------------------------------------------------------------------------
  // OAuth (Google / GitHub) — state-parameter flow
  // ---------------------------------------------------------------------------

  @Get('oauth/:provider')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Start an OAuth handshake; returns the provider authorize URL.' })
  async initiateOAuth(
    @Param(new ZodValidationPipe(oauthProviderSchema)) provider: OAuthProviderSlug,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { url, state } = await this.authService.initiateOAuth(provider);
    response.cookie(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      maxAge: OAUTH_STATE_TTL_MS,
      path: '/api/auth/oauth',
      sameSite: 'lax',
      secure: this.env.NODE_ENV === 'production',
    });
    return { url };
  }

  @Get('oauth/:provider/callback')
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'OAuth callback: exchange the code for a token pair.' })
  oauthCallback(
    @Param(new ZodValidationPipe(oauthProviderSchema)) provider: OAuthProviderSlug,
    @Query(new ZodValidationPipe(oauthCallbackSchema)) query: { code: string; state: string },
    @Req() req: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const browserState = req.cookies?.[OAUTH_STATE_COOKIE] as string | undefined;
    response.clearCookie(OAUTH_STATE_COOKIE, { path: '/api/auth/oauth' });
    return this.authService.handleOAuthCallback(
      provider,
      query.code,
      query.state,
      extractRequestContext(req),
      browserState,
    );
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Current authenticated user (auth smoke test).' })
  me() {
    // The real profile endpoint lives in UsersModule; this just proves the JWT works.
    return { authenticated: true };
  }
}
