import { Inject, Injectable } from '@nestjs/common';
import type { AiProvider } from '@repo/ai';
import type { ApiEnv } from '@repo/config';
import type { Logger } from '@repo/observability';
import { atsResultSchema, type AtsMatchResult } from '@repo/shared';

import { AI_PROVIDER, ENV } from '../../config/config.module';
import { APP_LOGGER } from '../../config/logging.provider';

import { AtsError, AtsErrorCode } from './ats.errors';
import { extractJsonObject } from './ats.json';
import { buildAtsSystemPrompt, buildAtsUserPrompt } from './ats.prompts';

export interface AtsAnalyzeInput {
  resumeText: string;
  jobDescription: string;
  jobTitle?: string;
}

/**
 * ATS matching engine. Compares a parsed resume against a job description and
 * returns a rubric-based match result (score, dimension breakdown, missing
 * keywords, and actionable suggestions).
 *
 * Provider-agnostic: talks to `AiProvider` (OpenRouter or the mock fallback),
 * so it is trivially unit-testable with a fake provider.
 */
@Injectable()
export class AtsService {
  constructor(
    @Inject(AI_PROVIDER) private readonly ai: AiProvider,
    @Inject(ENV) private readonly env: ApiEnv,
    @Inject(APP_LOGGER) private readonly logger: Logger,
  ) {}

  async analyze(input: AtsAnalyzeInput): Promise<AtsMatchResult> {
    this.assertInput(input);

    const model = this.env.OPENROUTER_MODEL;
    const response = await this.generate(input, model);
    return this.parseResult(response.content, model);
  }

  // -------------------------------------------------------------------------
  // Private
  // -------------------------------------------------------------------------

  private assertInput(input: AtsAnalyzeInput): void {
    if (!input.resumeText || input.resumeText.trim().length === 0) {
      throw new AtsError(
        AtsErrorCode.INVALID_RESPONSE,
        'This resume has no extractable text. Please upload a text-based PDF or DOCX.',
        422,
      );
    }
    if (!input.jobDescription || input.jobDescription.trim().length === 0) {
      throw new AtsError(AtsErrorCode.INVALID_RESPONSE, 'A job description is required.', 422);
    }
  }

  private async generate(input: AtsAnalyzeInput, model: string) {
    try {
      return await this.ai.generate({
        model,
        responseFormat: 'json',
        maxTokens: 2000,
        temperature: 0.2,
        messages: [
          { role: 'system', content: buildAtsSystemPrompt() },
          { role: 'user', content: buildAtsUserPrompt(input) },
        ],
      });
    } catch (error) {
      if (error instanceof AtsError) throw error;
      this.logger.warn({ err: error, model }, 'ATS provider call failed');
      throw new AtsError(
        AtsErrorCode.PROVIDER_UNAVAILABLE,
        'The matching service is temporarily unavailable. Please try again later.',
      );
    }
  }

  private parseResult(content: string, model: string): AtsMatchResult {
    const json = extractJsonObject(content);
    if (json === null) {
      this.logger.warn({ model }, 'ATS provider returned non-JSON output');
      throw new AtsError(
        AtsErrorCode.INVALID_RESPONSE,
        'The matching service returned an unreadable result. Please try again.',
      );
    }

    const parsed = atsResultSchema.safeParse(json);
    if (!parsed.success) {
      this.logger.warn({ model, issues: parsed.error.issues }, 'ATS provider returned a malformed result');
      throw new AtsError(
        AtsErrorCode.INVALID_RESPONSE,
        'The matching service returned an incomplete result. Please try again.',
      );
    }
    return parsed.data;
  }
}
