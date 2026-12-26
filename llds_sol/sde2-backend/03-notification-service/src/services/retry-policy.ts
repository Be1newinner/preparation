export interface RetryPolicy {
  maxAttempts: number;
  /** Wait before the next attempt; attempt starts at 1. */
  delayMs(attempt: number): number;
}

export const exponentialBackoff = (maxAttempts: number, baseMs: number): RetryPolicy => ({
  maxAttempts,
  delayMs: (attempt) => baseMs * 2 ** (attempt - 1),
});
