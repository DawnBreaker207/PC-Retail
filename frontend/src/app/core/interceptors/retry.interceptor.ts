import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';
import { SKIP_RETRY } from './http-context.tokens';

export interface RetryInterceptorOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitterRatio?: number;
}

function computeBackoffDelay(
  attempt: number,
  baseDelayMs: number,
  maxDelayMs: number,
  jitterRatio: number,
): number {
  const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
  const jitter = exp * jitterRatio * Math.random();
  return Math.round(exp + jitter);
}

/**
 * Exponential Backoff + Jitter retry interceptor.
 * Only retries transient network/5xx errors (`status === 0 || status >= 500`)
 * for idempotent `GET` requests or requests carrying an `Idempotency-Key` header.
 */
export function createRetryInterceptor(options: RetryInterceptorOptions = {}): HttpInterceptorFn {
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 300;
  const maxDelayMs = options.maxDelayMs ?? 4000;
  const jitterRatio = options.jitterRatio ?? 0.25;

  return (req, next) => {
    if (req.context.get(SKIP_RETRY)) {
      return next(req);
    }

    const isIdempotent = req.method === 'GET' || req.headers.has('Idempotency-Key');
    if (!isIdempotent) {
      return next(req);
    }

    return next(req).pipe(
      retry({
        count: maxRetries,
        delay: (err: HttpErrorResponse, attempt: number) => {
          const isTransient = err.status === 0 || err.status >= 500;
          if (!isTransient) {
            return throwError(() => err);
          }
          return timer(computeBackoffDelay(attempt, baseDelayMs, maxDelayMs, jitterRatio));
        },
      }),
    );
  };
}

export const retryInterceptor: HttpInterceptorFn = createRetryInterceptor();
