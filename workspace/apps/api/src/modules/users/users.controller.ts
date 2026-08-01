import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { UpdateProfileInput } from '@repo/shared';
import { updateProfileSchema } from '@repo/shared';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

import { UsersService } from './users.service';

/**
 * Authenticated user & profile endpoints. Business logic lives in
 * UsersService; repositories (packages/db) own all DB access.
 */
@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the current user and their profile.' })
  getMe(@CurrentUser() authUser: AuthenticatedUser) {
    return this.usersService.getMe(authUser.userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update the current user profile.' })
  updateProfile(
    @CurrentUser() authUser: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateProfileSchema)) dto: UpdateProfileInput,
  ) {
    return this.usersService.updateProfile(authUser.userId, dto);
  }

  @Delete('me')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete the current account (GDPR delete).' })
  deleteAccount(@CurrentUser() authUser: AuthenticatedUser) {
    return this.usersService.deleteAccount(authUser.userId);
  }
}
