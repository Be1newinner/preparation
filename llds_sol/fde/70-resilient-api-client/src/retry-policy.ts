import type { HttpRequest, HttpResponse } from "./http.ts";

export interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
}

const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(["GET", "PUT", "DELETE"]);

export class RetryPolicy {
  readonly maxAttempts: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly random: () => number;

  constructor({ maxAttempts, baseDelayMs, maxDelayMs }: RetryOptions, random: () => number = Math.random) {
    this.maxAttempts = maxAttempts;
    this.baseDelayMs = baseDelayMs;
    this.maxDelayMs = maxDelayMs;
    this.random = random;
  }

  isRetryableStatus(status: number): boolean {
    return RETRYABLE_STATUSES.has(status);
  }

  /** After a timeout or a 500 we don't know if the vendor did the work, so repeating must be harmless. */
  isSafeToRepeat(request: HttpRequest): boolean {
    return IDEMPOTENT_METHODS.has(request.method) || request.idempotencyKey !== undefined;
  }

  /** The vendor's Retry-After wins. Otherwise exponential backoff with full jitter. */
  delayMs(attempt: number, response: HttpResponse | null, nowMs: number): number {
    const askedMs = response && parseRetryAfterMs(response.headers["retry-after"], nowMs);
    if (askedMs !== null) return askedMs;
    const ceilingMs = Math.min(this.maxDelayMs, this.baseDelayMs * 2 ** (attempt - 1));
    return Math.round(this.random() * ceilingMs);
  }
}

/** Retry-After is either seconds or an HTTP date. */
export function parseRetryAfterMs(header: string | undefined, nowMs: number): number | null {
  if (!header) return null;
  if (/^\d+$/.test(header.trim())) return Number(header) * 1000;
  const dateMs = Date.parse(header);
  return Number.isNaN(dateMs) ? null : Math.max(0, dateMs - nowMs);
}
