import { createHmac, timingSafeEqual } from "node:crypto";
import type { Clock } from "../../../../shared/clock.ts";

export const sign = (secret: string, timestampMs: number, rawBody: string): string =>
  createHmac("sha256", secret).update(`${timestampMs}.${rawBody}`).digest("hex");

export class SignatureVerifier {
  private readonly secret: string;
  private readonly toleranceMs: number;
  private readonly clock: Clock;

  constructor(secret: string, toleranceMs: number, clock: Clock) {
    this.secret = secret;
    this.toleranceMs = toleranceMs;
    this.clock = clock;
  }

  /** The timestamp is signed too, so an old captured request can't be sent again later. */
  isValid(rawBody: string, timestampMs: number, signature: string): boolean {
    if (!(Math.abs(this.clock.nowMs() - timestampMs) <= this.toleranceMs)) return false;
    const expected = Buffer.from(sign(this.secret, timestampMs, rawBody));
    const actual = Buffer.from(signature);
    // timingSafeEqual throws on different lengths; === would leak how many characters match
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
