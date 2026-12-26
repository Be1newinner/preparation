import { SlidingLogLimiter } from './src/service.ts';
import type { SlidingLogLimiterConfig } from "./src/service.ts"

const config: SlidingLogLimiterConfig = {
    maxRequests: 5,
    windowMs: 500
}

const nowMs = Date.now();

const limiter = new SlidingLogLimiter(config, nowMs);

function api(clientID: string): string {
    const rateLimit = limiter.allow(clientID);
    if (rateLimit.allow) return "API IS EXECUTED";
    else return `Please retry after ${rateLimit.retryAfterMs}`
}

console.log(api("dwsd4894d98234d9"));
