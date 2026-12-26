export interface Decision {
  allowed: boolean;
  remaining: number;
  /** A duration, not a timestamp. 0 when allowed. */
  retryAfterMs: number;
}
