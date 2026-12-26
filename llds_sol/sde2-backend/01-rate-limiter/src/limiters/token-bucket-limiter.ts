import type { Clock } from "../../../../shared/clock.ts";
import type { Decision } from "../entities/decision.ts";
import { assertPositive, assertPositiveInteger } from "../entities/rule.ts";
import type { RateLimiter } from "./rate-limiter.ts";

interface Bucket {
  tokens: number;
  refilledAtMs: number;
}

/** O(1) per client. Allows a burst up to capacity, then a steady rate. */
export class TokenBucketLimiter implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly capacity: number;
  private readonly refillPerSecond: number;
  private readonly clock: Clock;

  constructor(capacity: number, refillPerSecond: number, clock: Clock) {
    assertPositiveInteger("capacity", capacity);
    assertPositive("refillPerSecond", refillPerSecond);
    this.capacity = capacity;
    this.refillPerSecond = refillPerSecond;
    this.clock = clock;
  }

  allow(clientId: string): Decision {
    const bucket = this.refilledBucket(clientId);
    if (bucket.tokens < 1) {
      const retryAfterMs = Math.ceil(((1 - bucket.tokens) * 1000) / this.refillPerSecond);
      return { allowed: false, remaining: 0, retryAfterMs };
    }
    bucket.tokens -= 1;
    return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterMs: 0 };
  }

  /** Refills lazily from elapsed time, so no timer per client is needed. */
  private refilledBucket(clientId: string): Bucket {
    const nowMs = this.clock.nowMs();
    const bucket = this.buckets.get(clientId) ?? { tokens: this.capacity, refilledAtMs: nowMs };
    const earned = ((nowMs - bucket.refilledAtMs) * this.refillPerSecond) / 1000;
    bucket.tokens = Math.min(this.capacity, bucket.tokens + earned);
    bucket.refilledAtMs = nowMs;
    this.buckets.set(clientId, bucket);
    return bucket;
  }
}
