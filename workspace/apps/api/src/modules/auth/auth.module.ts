import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import type { ApiEnv } from '@repo/config';
import { EmailService, createEmailProvider } from '@repo/email';
import type { Logger } from '@repo/observability';

import { ENV } from '../../config/config.module';
import { APP_LOGGER } from '../../config/logging.provider';

import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OAuthService } from './oauth.service';
import { OAuthStateStore } from './oauth-state.store';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: ApiEnv) => ({
        secret: env.JWT_ACCESS_SECRET,
        signOptions: {
          expiresIn: env.JWT_ACCESS_TTL_SECONDS,
          issuer: env.JWT_ISSUER,
          audience: env.JWT_AUDIENCE,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    OAuthService,
    JwtStrategy,
    {
      // Email delivery is best-effort; in dev it logs, in prod it sends via Resend.
      provide: EmailService,
      inject: [ENV, APP_LOGGER],
      useFactory: (env: ApiEnv, logger: Logger) =>
        new EmailService(
          createEmailProvider(env.RESEND_API_KEY, env.EMAIL_FROM, logger, env.NODE_ENV),
          logger,
          env.EMAIL_FROM,
        ),
    },
    OAuthStateStore,
  ],
  exports: [AuthService],
})
export class AuthModule {}
