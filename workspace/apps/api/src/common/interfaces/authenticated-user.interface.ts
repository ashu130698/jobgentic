import type { UserRole } from '@repo/shared';

/**
 * The authenticated principal attached to `request.user` by JwtStrategy.
 * Available in handlers via the @CurrentUser() decorator.
 */
export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: UserRole;
}
