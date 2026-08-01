import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AtsMatchInput } from '@repo/shared';
import { atsMatchInputSchema } from '@repo/shared';

import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

import { AtsService } from './ats.service';

/**
 * Stateless ATS endpoint: match raw resume text against a job description.
 * (The resume-scoped variant lives in the resumes module, which reuses
 * AtsService after loading the parsed text from storage metadata.)
 */
@ApiTags('ats')
@ApiBearerAuth()
@Controller('ats')
export class AtsController {
  constructor(private readonly atsService: AtsService) {}

  @Post('match')
  @ApiOperation({ summary: 'Score a resume against a job description (ATS match).' })
  async match(@Body(new ZodValidationPipe(atsMatchInputSchema)) dto: AtsMatchInput) {
    return this.atsService.analyze({
      resumeText: dto.resumeText ?? '',
      jobDescription: dto.jobDescription,
      jobTitle: dto.jobTitle,
    });
  }
}
