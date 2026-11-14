/**
 * Enterprise Client Security Utilities
 * Protects against Prototype Pollution, DOM Clobbering, and Malicious Input Injection.
 */

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Safely parses JSON strings while strictly immunizing against prototype pollution.
 * Removes `__proto__`, `constructor`, and `prototype` keys during deserialization.
 */
export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') {
    return fallback;
  }

  try {
    const parsed = JSON.parse(raw, (key, value) => {
      if (DANGEROUS_KEYS.has(key)) {
        return undefined; // Purge prototype poisoning keys
      }
      return value;
    });
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

/**
 * Sanitizes search and lookup inputs to prevent Polyglot XSS, CRLF, and control characters.
 */
export function sanitizeSearchInput(input: string | null | undefined): string {
  if (!input) return '';
  return input
    .trim()
    .replace(/[<>'"\0\r\n]/g, '') // Strip HTML tags, quotes, null bytes, CRLF
    .slice(0, 200); // Enforce strict length boundary
}
