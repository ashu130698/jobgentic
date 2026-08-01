import { Module } from '@nestjs/common';
import { ResumeParser } from '@repo/resume';

import { AtsModule } from '../ats/ats.module';

import { ResumesController } from './resumes.controller';
import { ResumesService } from './resumes.service';

@Module({
  imports: [AtsModule],
  controllers: [ResumesController],
  providers: [ResumesService, ResumeParser],
})
export class ResumesModule {}
