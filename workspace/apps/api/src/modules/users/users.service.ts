import { Injectable } from '@nestjs/common';
import { ProfileRepository, UserRepository, withTransaction } from '@repo/db';
import type { ProfileResponse, UpdateProfileInput, UserResponse } from '@repo/shared';
import { AppError, ErrorCodes } from '@repo/shared';

import { toProfileResponse, toUserResponse } from '../../common/mappers/user.mapper';

export interface MeResponse {
  user: UserResponse;
  profile: ProfileResponse | null;
}

/**
 * UsersService — application-layer logic for user & profile management.
 * DB access is delegated to repositories; mappers own serialization.
 */
@Injectable()
export class UsersService {
  constructor(
    private readonly users: UserRepository,
    private readonly profiles: ProfileRepository,
  ) {}

  async getMe(userId: string): Promise<MeResponse> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new AppError(ErrorCodes.USER_NOT_FOUND, 'User not found.', 404);
    }

    const profile = await this.profiles.findByUserId(userId);
    return { user: toUserResponse(user), profile: toProfileResponse(profile) };
  }

  async updateProfile(userId: string, dto: UpdateProfileInput): Promise<ProfileResponse> {
    const profile = await this.profiles.findByUserId(userId);
    if (!profile) {
      throw new AppError(ErrorCodes.RESOURCE_NOT_FOUND, 'Profile not found.', 404);
    }

    const updated = await this.profiles.update(userId, dto);
    const response = toProfileResponse(updated);
    if (!response) {
      throw new AppError(ErrorCodes.INTERNAL_ERROR, 'Failed to serialize profile.', 500);
    }
    return response;
  }

  /**
   * GDPR-style account deletion. We soft-delete (tombstone) rather than purge:
   * legal/audit records remain, and the account can be restored by admins. A
   * separate data-retention job handles the actual purge after the mandated
   * grace period.
   */
  async deleteAccount(userId: string): Promise<{ success: true }> {
    await withTransaction(async (tx) => {
      await this.users.softDelete(userId, tx);
      // Kill all sessions immediately.
      await this.users.revokeAllUserRefreshTokens(userId, tx);
    });
    return { success: true };
  }
}
