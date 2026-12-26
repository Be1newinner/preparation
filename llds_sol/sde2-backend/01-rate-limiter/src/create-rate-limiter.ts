import { systemClock, type Clock } from "../../../shared/clock.ts";
import type { Rule } from "./entities/rule.ts";
import { FixedWindowLimiter } from "./limiters/fixed-window-limiter.ts";
import type { RateLimiter } from "./limiters/rate-limiter.ts";
import { SlidingLogLimiter } from "./limiters/sliding-log-limiter.ts";
import { TokenBucketLimiter } from "./limiters/token-bucket-limiter.ts";

/** The only place that knows every algorithm. */
export function createRateLimiter(rule: Rule, clock: Clock = systemClock): RateLimiter {
  switch (rule.algorithm) {
    case "fixed-window":
      return new FixedWindowLimiter(rule.maxRequests, rule.windowMs, clock);
    case "sliding-log":
      return new SlidingLogLimiter(rule.maxRequests, rule.windowMs, clock);
    case "token-bucket":
      return new TokenBucketLimiter(rule.capacity, rule.refillPerSecond, clock);
  }
}
