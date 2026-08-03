import { Module } from '@nestjs/common';

import { AnswerEvaluatorService } from './evaluator.service';
import { InterviewService } from './interview.service';
import { InterviewsController } from './interviews.controller';

@Module({
  controllers: [InterviewsController],
  providers: [InterviewService, AnswerEvaluatorService],
  exports: [InterviewService, AnswerEvaluatorService],
})
export class InterviewsModule {}