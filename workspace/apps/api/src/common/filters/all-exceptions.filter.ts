import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@repo/db';
import type { Logger } from '@repo/observability';
import { AppError, ErrorCodes } from '@repo/shared';
import type { Response } from 'express';

interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
  path: string;
  timestamp: string;
  requestId?: string;
}

/**
 * Global exception filter: converts ANY thrown error into a consistent JSON
 * envelope, logs it, and never leaks internal error messages to clients.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<{ path?: string; url?: string; requestId?: string }>();

    const resolved = this.resolve(exception);

    if (resolved.statusCode >= 500) {
      this.logger.error(
        { err: exception, path: request.path ?? request.url, requestId: request.requestId },
        `unhandled error: ${resolved.message}`,
      );
    } else {
      this.logger.warn(
        { err: exception, path: request.path ?? request.url, requestId: request.requestId },
        `request failed: ${resolved.message}`,
      );
    }

    const body: ErrorBody = {
      statusCode: resolved.statusCode,
      code: resolved.code,
      message: resolved.message,
      path: request.url ?? request.path ?? '/',
      timestamp: new Date().toISOString(),
      requestId: request.requestId,
    };
    if (resolved.details !== undefined) {
      body.details = resolved.details;
    }

    response.status(resolved.statusCode).json(body);
  }

  private resolve(exception: unknown): { statusCode: number; code: string; message: string; details?: unknown } {
    // 1) Our own domain errors carry a stable machine-readable code.
    if (exception instanceof AppError) {
      return {
        statusCode: exception.statusCode,
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    }

    // 2) NestJS HTTP exceptions (BadRequestException from the zod pipe, etc.).
    if (exception instanceof HttpException) {
      const res = exception.getResponse();
      if (typeof res === 'string') {
        return { statusCode: exception.getStatus(), code: ErrorCodes.INTERNAL_ERROR, message: res };
      }
      const body = res as { message?: string | string[]; code?: string; details?: unknown };
      return {
        statusCode: exception.getStatus(),
        code: body.code ?? ErrorCodes.INTERNAL_ERROR,
        message: Array.isArray(body.message) ? body.message.join(', ') : (body.message ?? exception.message),
        details: body.details,
      };
    }

    // 3) Prisma unique-constraint violations -> 409 so clients can handle
    //    retries (e.g. double-submitted register forms).
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        return { statusCode: HttpStatus.CONFLICT, code: ErrorCodes.CONFLICT, message: 'Resource already exists.' };
      }
    }

    // 4) Unknown errors -> generic 500, never leak the internal message.
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCodes.INTERNAL_ERROR,
      message: 'Internal server error.',
    };
  }
}

// Re-exported for the health module to throw a consistent "db down" error.
export { ServiceUnavailableException, BadRequestException };
