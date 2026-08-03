import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  answerSubmissionSchema,
  interviewConfigSchema,
  type AnswerSubmission,
  type InterviewConfig,
  type InterviewSessionResponse,
} from '@repo/shared';
import type { Response } from 'express';


import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

import { AnswerEvaluatorService } from './evaluator.service';
import { InterviewService } from './interview.service';

@ApiTags('interviews')
@ApiBearerAuth()
@Controller('interviews')
export class InterviewsController {
  constructor(
    private readonly interviewService: InterviewService,
    private readonly evaluatorService: AnswerEvaluatorService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new interview session.' })
  async createSession(
    @Body(new ZodValidationPipe(interviewConfigSchema)) dto: InterviewConfig,
    @CurrentUser() authUser: AuthenticatedUser,
  ): Promise<InterviewSessionResponse> {
    return this.interviewService.createSession({
      userId: authUser.userId,
      title: dto.role,
      config: dto,
    });
  }

  @Post(':sessionId/questions')
  @ApiOperation({ summary: 'Generate interview questions from resume and job description.' })
  async generateQuestions(
    @Param('sessionId') sessionId: string,
    @Body('resumeText') resumeText: string,
    @Body('jobDescription') jobDescription: string,
    @CurrentUser() _authUser: AuthenticatedUser,
  ) {
    return this.interviewService.generateQuestions({
      sessionId,
      resumeText,
      jobDescription,
    });
  }

  @Get(':sessionId')
  @ApiOperation({ summary: 'Get interview session details.' })
  async getSession(
    @Param('sessionId') sessionId: string,
    @CurrentUser() _authUser: AuthenticatedUser,
  ): Promise<InterviewSessionResponse | null> {
    return this.interviewService.getSession(sessionId);
  }

  @Get(':sessionId/stream')
  @ApiOperation({ summary: 'SSE stream of interview questions.' })
  async streamQuestions(
    @Param('sessionId') sessionId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) response: Response,
    @CurrentUser() _authUser: AuthenticatedUser,
  ): Promise<void> {
    const session = await this.interviewService.getSession(sessionId);
    if (!session) {
      response.status(404).json({ message: 'Session not found.' });
      return;
    }

    const questions = await this.interviewService.getQuestions(sessionId);

    response.setHeader('Content-Type', 'text/event-stream');
    response.setHeader('Cache-Control', 'no-cache');
    response.setHeader('Connection', 'keep-alive');
    response.setHeader('X-Accel-Buffering', 'no');

    req.on('close', () => {
      response.end();
    });

    for (const question of questions) {
      const event = JSON.stringify({
        type: 'question',
        data: {
          id: question.id,
          questionText: question.questionText,
          type: question.type,
          orderIndex: question.orderIndex,
        },
      });
      response.write(`data: ${event}\n\n`);
    }

    response.write('data: {"type":"done"}\n\n');
    response.end();
  }

  @Post(':sessionId/answer')
  @ApiOperation({ summary: 'Submit an answer and receive evaluation.' })
  async submitAnswer(
    @Param('sessionId') sessionId: string,
    @Body(new ZodValidationPipe(answerSubmissionSchema)) dto: AnswerSubmission,
    @CurrentUser() _authUser: AuthenticatedUser,
  ) {
    const questions = await this.interviewService.getQuestions(sessionId);
    const nextQuestion = questions.find((q) => !q.answer);

    if (!nextQuestion) {
      return { message: 'All questions have been answered.' };
    }

    const evaluation = await this.evaluatorService.evaluate({
      questionId: nextQuestion.id,
      questionText: nextQuestion.questionText,
      answerText: dto.answerText,
      resumeText: '',
      jobDescription: '',
    });

    return { evaluation, question: nextQuestion };
  }

  @Get(':sessionId/evaluations')
  @ApiOperation({ summary: 'Get all evaluations for a session.' })
  async getEvaluations(
    @Param('sessionId') sessionId: string,
    @CurrentUser() _authUser: AuthenticatedUser,
  ) {
    return this.evaluatorService.getEvaluations(sessionId);
  }
}