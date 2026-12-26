import { check, checkThrows } from "../../shared/check.ts";
import { FakeClock } from "../../shared/clock.ts";
import { createRateLimiter } from "./src/create-rate-limiter.ts";

const clock = new FakeClock();
const fixed = createRateLimiter({ algorithm: "fixed-window", maxRequests: 2, windowMs: 1000 }, clock);
check("fixed: a new client is allowed", fixed.allow("a"), { allowed: true, remaining: 1, retryAfterMs: 0 });
fixed.allow("a");
clock.advance(400);
check("fixed: over the limit, retry when the window ends", fixed.allow("a"), { allowed: false, remaining: 0, retryAfterMs: 600 });
check("fixed: clients don't affect each other", fixed.allow("b").allowed, true);
clock.advance(600);
check("fixed: a new window resets the count", fixed.allow("a").allowed, true);

const sliding = createRateLimiter({ algorithm: "sliding-log", maxRequests: 2, windowMs: 1000 }, clock);
clock.advance(900); // late in a window: fixed would let 4 requests through around the boundary
const burst = [sliding.allow("a").allowed, sliding.allow("a").allowed];
clock.advance(200);
check("sliding: no 2x burst across a boundary", [...burst, sliding.allow("a").allowed], [true, true, false]);
check("sliding: retry when the oldest request leaves", sliding.allow("a").retryAfterMs, 800);
clock.advance(800);
check("sliding: allowed exactly at retryAfterMs", sliding.allow("a").allowed, true);

const bucket = createRateLimiter({ algorithm: "token-bucket", capacity: 2, refillPerSecond: 2 }, clock);
bucket.allow("a");
bucket.allow("a");
check("bucket: empty, one token comes in 500 ms", bucket.allow("a").retryAfterMs, 500);
clock.advance(500);
check("bucket: refilled one token", [bucket.allow("a").allowed, bucket.allow("a").allowed], [true, false]);

checkThrows("config: a limit of 0 is rejected", () => createRateLimiter({ algorithm: "fixed-window", maxRequests: 0, windowMs: 1000 }), /maxRequests/);
