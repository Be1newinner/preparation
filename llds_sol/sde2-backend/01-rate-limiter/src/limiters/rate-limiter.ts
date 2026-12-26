import type { Decision } from "../entities/decision.ts";

/** The seam: a new algorithm is a new class, and callers don't change. */
export interface RateLimiter {
  allow(clientId: string): Decision;
}
