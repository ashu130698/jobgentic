import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { ApiEnvelope } from '@repo/shared';
import { map, Observable } from 'rxjs';

/**
 * Wraps every successful response in a stable envelope: { data, requestId }.
 * The requestId (set by RequestIdMiddleware) lets clients correlate failures
 * with server-side logs.
 */
@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiEnvelope<T>> {
  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiEnvelope<T>> {
    const request = context.switchToHttp().getRequest<{ requestId?: string }>();
    return next.handle().pipe(
      map((data) => ({
        data,
        requestId: request.requestId,
      })),
    );
  }
}
