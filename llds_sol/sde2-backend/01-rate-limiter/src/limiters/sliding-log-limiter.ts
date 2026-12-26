import type { Clock } from "../../../../shared/clock.ts";
import type { Decision } from "../entities/decision.ts";
import { assertPositive, assertPositiveInteger } from "../entities/rule.ts";
import type { RateLimiter } from "./rate-limiter.ts";

/** Exact in every window. Cost: stores up to maxRequests timestamps per client. */
export class SlidingLogLimiter implements RateLimiter {
  /** Invariant: each log holds only allowed requests, oldest first, at most maxRequests. */
  private readonly logs = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly clock: Clock;

  constructor(maxRequests: number, windowMs: number, clock: Clock) {
    assertPositiveInteger("maxRequests", maxRequests);
    assertPositive("windowMs", windowMs);
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.clock = clock;
  }

  allow(clientId: string): Decision {
    const nowMs = this.clock.nowMs();
    const log = (this.logs.get(clientId) ?? []).filter((atMs) => atMs > nowMs - this.windowMs);
    this.logs.set(clientId, log);
    if (log.length >= this.maxRequests) {
      return { allowed: false, remaining: 0, retryAfterMs: log[0] + this.windowMs - nowMs };
    }
    log.push(nowMs); // every allowed request must be recorded
    return { allowed: true, remaining: this.maxRequests - log.length, retryAfterMs: 0 };
  }
}
