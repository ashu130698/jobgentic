import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { ApiEnv } from '@repo/config';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { ENV, ConfigModule } from './config/config.module';
import { APP_LOGGER, appLoggerProvider } from './config/logging.provider';
import { AtsModule } from './modules/ats/ats.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { InterviewsModule } from './modules/interviews/interviews.module';
import { ResumesModule } from './modules/resumes/resumes.module';
import { UsersModule } from './modules/users/users.module';


/**
 * Root composition root.
 *
 * Global guards are registered here (order matters):
 *   1. ThrottlerGuard — rate limiting first, so even auth endpoints get abuse
 *      protection before any work is done.
 *   2. JwtAuthGuard   — requires a valid JWT unless the route is @Public().
 *   3. RolesGuard     — enforces @Roles(...) metadata for RBAC.
 */
@Module({
  imports: [
    ConfigModule,
    HealthModule,
    AuthModule,
    UsersModule,
    AtsModule,
    ResumesModule,
    InterviewsModule,
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: ApiEnv) => [{ ttl: env.THROTTLE_TTL_MS, limit: env.THROTTLE_LIMIT }],
    }),
  ],
  providers: [
    { provide: APP_LOGGER, useFactory: () => appLoggerProvider() },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
