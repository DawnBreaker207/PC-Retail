import { HttpContext, HttpContextToken } from '@angular/common/http';

/** Per-request opt-out of the global error toast (caller renders its own error UI). */
export const SKIP_ERROR_NOTIFICATION = new HttpContextToken<boolean>(() => false);

/** Per-request opt-out of HTTP retry logic. */
export const SKIP_RETRY = new HttpContextToken<boolean>(() => false);

/** Per-request opt-out of HTTP response caching & in-flight deduplication. */
export const BYPASS_CACHE = new HttpContextToken<boolean>(() => false);

/** Optional cache tag/prefix override for targeted invalidation. */
export const CACHE_TAG = new HttpContextToken<string | undefined>(() => undefined);

export function silent(): HttpContext {
  return new HttpContext().set(SKIP_ERROR_NOTIFICATION, true);
}
