import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ALLOWED_RESUME_MIME_TYPES } from '@repo/resume';
import type { AtsMatchForResumeInput } from '@repo/shared';
import { AppError, ErrorCodes, MAX_RESUME_UPLOAD_BYTES, atsMatchForResumeSchema } from '@repo/shared';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

import { ResumesService, type UploadedResumeFile } from './resumes.service';

/**
 * Resume upload & management. Multipart field name is `file`.
 *
 * - `POST /resumes`       → upload (PDF/DOCX, ≤ 10 MiB). The file is stored in
 *   object storage; the response carries the parse status (SUCCEEDED/FAILED)
 *   and a friendly error when a password-protected or corrupted file could
 *   not be read.
 * - `POST /resumes/:id/ats` → run an ATS match against the stored parsed text.
 */
@ApiTags('resumes')
@ApiBearerAuth()
@Controller('resumes')
export class ResumesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Post()
  @ApiOperation({ summary: 'Upload a resume (PDF or DOCX).' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_RESUME_UPLOAD_BYTES, files: 1 },
      fileFilter: (_req, file, cb) => {
        if (ALLOWED_RESUME_MIME_TYPES.has(file.mimetype)) {
          cb(null, true);
          return;
        }
        cb(
          new AppError(ErrorCodes.UNSUPPORTED_MEDIA_TYPE, 'Only PDF and DOCX resumes are supported.', 415),
          false,
        );
      },
    }),
  )
  async upload(
    @CurrentUser() authUser: AuthenticatedUser,
    @UploadedFile() file?: UploadedResumeFile,
  ) {
    const result = await this.resumesService.upload(authUser.userId, file);
    return result.resume;
  }

  @Get()
  @ApiOperation({ summary: 'List the current user’s resumes (newest first).' })
  list(@CurrentUser() authUser: AuthenticatedUser) {
    return this.resumesService.list(authUser.userId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single resume.' })
  get(@CurrentUser() authUser: AuthenticatedUser, @Param('id') id: string) {
    return this.resumesService.get(authUser.userId, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a resume (soft delete + storage cleanup).' })
  remove(@CurrentUser() authUser: AuthenticatedUser, @Param('id') id: string) {
    return this.resumesService.remove(authUser.userId, id);
  }

  @Post(':id/ats')
  @ApiOperation({ summary: 'Score the resume against a job description (ATS match).' })
  atsMatch(
    @CurrentUser() authUser: AuthenticatedUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(atsMatchForResumeSchema)) dto: AtsMatchForResumeInput,
  ) {
    return this.resumesService.atsMatch(authUser.userId, id, dto);
  }
}
