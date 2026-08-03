import { randomUUID } from 'node:crypto';

import { Inject, Injectable } from '@nestjs/common';
import {
  buildInterviewQuestionPrompt,
  buildInterviewSystemPrompt,
  extractJsonObject,
} from '@repo/ai';
import type { AiProvider } from '@repo/ai';
import type { ApiEnv } from '@repo/config';
import { InterviewRepository, withTransaction } from '@repo/db';
import type { Logger } from '@repo/observability';
import {
  AppError,
  ErrorCodes,
  interviewConfigSchema,
  type InterviewConfig,
  type InterviewQuestion,
} from '@repo/shared';

import { AI_PROVIDER, ENV } from '../../config/config.module';
import { APP_LOGGER } from '../../config/logging.provider';

export interface InterviewSessionResponse {
  id: string;
  userId: string;
  title: string;
  status: string;
  config: InterviewConfig;
  totalQuestions: number;
  completedQuestions: number;
  overallScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSessionInput {
  userId: string;
  title: string;
  config: InterviewConfig;
}

export interface GenerateQuestionsInput {
  sessionId: string;
  resumeText: string;
  jobDescription: string;
}

/**
 * InterviewService — manages interview sessions and question generation.
 *
 * Uses the AI provider to generate tailored interview questions from
 * the user's resume and job description. Questions are stored in the
 * database linked to the session.
 */
@Injectable()
export class InterviewService {
  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    @Inject(AI_PROVIDER) private readonly ai: AiProvider,
    private readonly interviews: InterviewRepository,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {}

  async createSession(input: CreateSessionInput): Promise<InterviewSessionResponse> {
    const config = interviewConfigSchema.parse(input.config);

    const session = await this.interviews.createSession({
      id: randomUUID(),
      userId: input.userId,
      title: input.title,
      status: 'DRAFT',
      configJson: config,
      totalQuestions: config.count,
      completedQuestions: 0,
      overallScore: null,
    });

    return this.toSessionResponse(session);
  }

  async generateQuestions(
    input: GenerateQuestionsInput,
  ): Promise<InterviewQuestion[]> {
    const session = await this.interviews.findById(input.sessionId);
    if (!session) {
      throw new AppError(ErrorCodes.RESOURCE_NOT_FOUND, 'Interview session not found.', 404);
    }

    if (session.status !== 'DRAFT') {
      throw new AppError(
        ErrorCodes.CONFLICT,
        'Questions have already been generated for this session.',
        409,
      );
    }

    const config = session.configJson as InterviewConfig;

    const systemPrompt = buildInterviewSystemPrompt(config.role, config.difficulty, config.questionTypes, config.count);
    const userPrompt = buildInterviewQuestionPrompt(input.resumeText, input.jobDescription, config);

    let content: string;
    try {
      const response = await this.ai.generate({
        model: this.env.OPENROUTER_MODEL,
        responseFormat: 'json',
        maxTokens: 4000,
        temperature: 0.3,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });
      content = response.content;
    } catch (error) {
      this.logger.error({ err: error }, 'AI question generation failed');
      throw new AppError(
        ErrorCodes.INTERNAL_ERROR,
        'Failed to generate interview questions. Please try again.',
        502,
      );
    }

    const json = extractJsonObject(content);
    if (json === null) {
      throw new AppError(
        ErrorCodes.INTERNAL_ERROR,
        'The AI returned an unreadable result. Please try again.',
        502,
      );
    }

    const questions = this.validateQuestions(json, config.count);

    await withTransaction(async (tx) => {
      for (const q of questions) {
        await this.interviews.createQuestion({
          id: randomUUID(),
          sessionId: session.id,
          questionText: q.questionText,
          type: q.type,
          difficulty: q.difficulty,
          orderIndex: q.orderIndex,
          contextJson: q.context ?? null,
        }, tx);
      }
      await this.interviews.update(session.id, {
        status: 'IN_PROGRESS',
        totalQuestions: questions.length,
      }, tx);
    });

    return this.interviews.findQuestionsBySession(session.id);
  }

  async getSession(id: string): Promise<InterviewSessionResponse | null> {
    const session = await this.interviews.findById(id);
    if (!session) return null;
    return this.toSessionResponse(session);
  }

  async getQuestions(sessionId: string) {
    return this.interviews.findQuestionsBySession(sessionId);
  }

  async listSessions(userId: string): Promise<InterviewSessionResponse[]> {
    const sessions = await this.interviews.findByUser(userId);
    return sessions.map((s) => this.toSessionResponse(s));
  }

  private validateQuestions(json: unknown, expectedCount: number): InterviewQuestion[] {
    if (!Array.isArray(json)) {
      throw new AppError(ErrorCodes.INTERNAL_ERROR, 'AI response is not a valid array.', 502);
    }

    if (json.length !== expectedCount) {
      throw new AppError(
        ErrorCodes.INTERNAL_ERROR,
        `Expected ${expectedCount} questions but got ${json.length}.`,
        502,
      );
    }

    return json.map((item: unknown, index: number) => {
      const obj = item as Record<string, unknown>;
      if (typeof obj.questionText !== 'string' || obj.questionText.trim().length === 0) {
        throw new AppError(ErrorCodes.INTERNAL_ERROR, `Question ${index + 1} missing questionText.`, 502);
      }
      if (!['TECHNICAL', 'BEHAVIORAL', 'EXPERIENTIAL', 'SITUATIONAL'].includes(obj.type as string)) {
        throw new AppError(ErrorCodes.INTERNAL_ERROR, `Question ${index + 1} has invalid type.`, 502);
      }
      if (!['EASY', 'MEDIUM', 'HARD'].includes(obj.difficulty as string)) {
        throw new AppError(ErrorCodes.INTERNAL_ERROR, `Question ${index + 1} has invalid difficulty.`, 502);
      }
      return {
        id: '',
        sessionId: '',
        questionText: obj.questionText,
        type: obj.type as string,
        difficulty: obj.difficulty as string,
        orderIndex: index,
        context: (obj.context as Record<string, unknown>) ?? {},
      };
    });
  }

  private toSessionResponse(session: Record<string, unknown>): InterviewSessionResponse {
    return {
      id: session.id as string,
      userId: session.userId as string,
      title: session.title as string,
      status: session.status as string,
      config: session.configJson as InterviewConfig,
      totalQuestions: session.totalQuestions as number,
      completedQuestions: session.completedQuestions as number,
      overallScore: (session.overallScore as number) ?? null,
      createdAt: (session.createdAt as Date).toISOString(),
      updatedAt: (session.updatedAt as Date).toISOString(),
    };
  }
}