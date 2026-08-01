import type { Profile, User } from '@repo/db';
import type { ProfileResponse, UserResponse } from '@repo/shared';

/**
 * Maps persisted DB rows to the public API response shapes.
 *
 * Separating mappers from services keeps serialization concerns out of the
 * business logic and makes the response contracts explicit.
 */

export function toUserResponse(user: User): UserResponse {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    locale: user.locale,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    status: user.status,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toProfileResponse(profile: Profile | null): ProfileResponse | null {
  if (!profile) {
    return null;
  }
  return {
    headline: profile.headline,
    experienceLevel: profile.experienceLevel,
    currentRole: profile.currentRole,
    targetRoles: asStringArray(profile.targetRoles),
    skills: asStringArray(profile.skills),
    bio: profile.bio,
    timezone: profile.timezone,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}
