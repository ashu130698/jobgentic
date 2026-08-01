import { Inject, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import type { ApiEnv } from '@repo/config';
import type { UserRole } from '@repo/shared';
import { ExtractJwt, Strategy } from 'passport-jwt';

import type { AuthenticatedUser } from '../../../common/interfaces/authenticated-user.interface';
import { ENV } from '../../../config/config.module';

/** Shape of the signed access-token payload (claims). */
export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

/**
 * Validates `Authorization: Bearer <jwt>` access tokens. The `validate()`
 * result becomes `request.user` and is exposed via @CurrentUser().
 *
 * We validate issuer + audience + algorithm (HS256 only) to reject tokens
 * minted elsewhere.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@Inject(ENV) private readonly env: ApiEnv) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: env.JWT_ACCESS_SECRET,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      algorithms: ['HS256'],
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }
}
