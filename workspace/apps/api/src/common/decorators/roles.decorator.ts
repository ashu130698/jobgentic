import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@repo/shared';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route to specific roles (enforced by RolesGuard).
 *
 * Usage: `@Roles('ADMIN')` on a controller handler.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
