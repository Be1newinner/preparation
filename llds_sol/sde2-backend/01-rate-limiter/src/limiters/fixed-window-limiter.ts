import type { Clock } from "../../../../shared/clock.ts";
import type { Decision } from "../entities/decision.ts";
import { assertPositive, assertPositiveInteger } from "../entities/rule.ts";
import type { RateLimiter } from "./rate-limiter.ts";

interface Window {
  startMs: number;
  count: number;
}

/** O(1) time and memory per client. Weakness: up to 2x the limit around a window boundary. */
export class FixedWindowLimiter implements RateLimiter {
  private readonly windows = new Map<string, Window>();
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
    const startMs = Math.floor(nowMs / this.windowMs) * this.windowMs;
    let window = this.windows.get(clientId);
    if (!window || window.startMs !== startMs) {
      window = { startMs, count: 0 };
      this.windows.set(clientId, window);
    }
    if (window.count >= this.maxRequests) {
      return { allowed: false, remaining: 0, retryAfterMs: startMs + this.windowMs - nowMs };
    }
    window.count++;
    return { allowed: true, remaining: this.maxRequests - window.count, retryAfterMs: 0 };
  }
}
