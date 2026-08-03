import { Inject, Injectable } from '@nestjs/common';
import {
  buildEvaluationPrompt,
  buildEvaluationSystemPrompt,
  extractJsonObject,
} from '@repo/ai';
import type { AiProvider } from '@repo/ai';
import type { ApiEnv } from '@repo/config';
import { InterviewRepository, withTransaction } from '@repo/db';
import type { Logger } from '@repo/observability';
import {
  AppError,
  ErrorCodes,
  evaluationResultSchema,
  type EvaluationResult,
} from '@repo/shared';

import { AI_PROVIDER, ENV } from '../../config/config.module';
import { APP_LOGGER } from '../../config/logging.provider';

export interface EvaluatorInput {
  questionId: string;
  questionText: string;
  answerText: string;
  resumeText: string;
  jobDescription: string;
}

/**
 * AnswerEvaluatorService — evaluates candidate answers using the AI provider.
 *
 * Scores answers on four dimensions (relevance, clarity, depth, communication)
 * and returns strengths, weaknesses, and improvement suggestions.
 */
@Injectable()
export class AnswerEvaluatorService {
  constructor(
    @Inject(ENV) private readonly env: ApiEnv,
    @Inject(AI_PROVIDER) private readonly ai: AiProvider,
    private readonly interviews: InterviewRepository,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {}

  async evaluate(input: EvaluatorInput): Promise<EvaluationResult> {
    const question = await this.interviews.findQuestionById(input.questionId);
    if (!question) {
      throw new AppError(ErrorCodes.RESOURCE_NOT_FOUND, 'Question not found.', 404);
    }

    const systemPrompt = buildEvaluationSystemPrompt();
    const userPrompt = buildEvaluationPrompt(
      input.questionText,
      input.answerText,
      input.resumeText,
      input.jobDescription,
    );

    let content: string;
    try {
      const response = await this.ai.generate({
        model: this.env.OPENROUTER_MODEL,
        responseFormat: 'json',
        maxTokens: 3000,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });
      content = response.content;
    } catch (error) {
      this.logger.error({ err: error }, 'AI evaluation failed');
      throw new AppError(
        ErrorCodes.INTERNAL_ERROR,
        'Failed to evaluate answer. Please try again.',
        502,
      );
    }

    const json = extractJsonObject(content);
    if (json === null) {
      throw new AppError(
        ErrorCodes.INTERNAL_ERROR,
        'The AI returned an unreadable evaluation result.',
        502,
      );
    }

    const parsed = evaluationResultSchema.safeParse(json);
    if (!parsed.success) {
      this.logger.warn({ issues: parsed.error.issues }, 'AI evaluation schema mismatch');
      throw new AppError(
        ErrorCodes.INTERNAL_ERROR,
        'The evaluation result could not be parsed.',
        502,
      );
    }

    const result = parsed.data;

    await withTransaction(async (tx) => {
      await this.interviews.createAnswer({
        id: randomUUID(),
        sessionQuestionId: input.questionId,
        answerText: input.answerText,
        score: result.score,
        dimensionsJson: result.dimensions,
        strengthsJson: result.strengths,
        weaknessesJson: result.weaknesses,
        suggestionsJson: result.suggestions,
      }, tx);

      const answers = await this.interviews.findAnswersBySession(
        (await this.interviews.findQuestionById(input.questionId))!.sessionId,
        tx,
      );

      if (answers.length > 0) {
        const avgScore =
          answers.reduce((sum, a) => sum + (a.score ?? 0), 0) / answers.length;
        await this.interviews.update(
          (await this.interviews.findQuestionById(input.questionId))!.sessionId,
          {
            overallScore: Math.round(avgScore),
            completedQuestions: answers.length,
          },
          tx,
        );
      }
    });

    return result;
  }

  async getEvaluations(sessionId: string): Promise<EvaluationResult[]> {
    const answers = await this.interviews.findAnswersBySession(sessionId);
    return answers.map((a) => ({
      questionId: a.sessionQuestionId,
      score: a.score ?? 0,
      dimensions: (a.dimensionsJson ?? {}) as EvaluationResult['dimensions'],
      strengths: (a.strengthsJson ?? []) as string[],
      weaknesses: (a.weaknessesJson ?? []) as string[],
      suggestions: (a.suggestionsJson ?? []) as string[],
    }));
  }
}