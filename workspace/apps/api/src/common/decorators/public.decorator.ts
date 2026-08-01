import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route as publicly accessible (skips the global JwtAuthGuard).
 * Use on login/register/oauth/health routes.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
