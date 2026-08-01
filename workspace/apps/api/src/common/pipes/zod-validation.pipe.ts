import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { ErrorCodes, type ZodType } from '@repo/shared';

/**
 * Validates and transforms request payloads with a Zod schema.
 *
 * Usage (per-route binding keeps schemas explicit):
 *   @Body(new ZodValidationPipe(loginSchema)) dto: LoginInput
 *
 * When constructed without a schema (global pipe) it is a harmless no-op so we
 * can register it globally without affecting schemaless routes.
 */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private readonly schema?: ZodType) {}

  transform(value: unknown, _metadata: ArgumentMetadata): unknown {
    if (!this.schema) {
      return value;
    }

    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        code: ErrorCodes.VALIDATION_FAILED,
        message: 'Validation failed.',
        details: result.error.issues,
      });
    }

    return result.data;
  }
}
