import type { Clock } from './src/inMemCache.ts';
import { SlidingLogLimiter } from './src/service.ts';
import type { SlidingLogLimiterConfig, RateLimitResult } from "./src/service.ts"

const config: SlidingLogLimiterConfig = {
    maxRequests: 5,
    windowMs: 500,
}

let t = 0;
const limiter = new SlidingLogLimiter(config, () => t);

function api(clientID: string): RateLimitResult {
    return limiter.allow(clientID);
}

console.log(api("dwsd4894d98234d9"));
console.log(api("dwsd4894d98234d91"));
t = 100
console.log(api("dwsd4894d98234d9"));
console.log(api("dwsd4894d98234d91"));
t = 200
console.log(api("dwsd4894d98234d9"));
t = 300
console.log(api("dwsd4894d98234d9"));
console.log(api("dwsd4894d98234d91"));
t = 400
console.log(api("dwsd4894d98234d9"));
t = 450
console.log(api("dwsd4894d98234d9"));
t = 490
console.log(api("dwsd4894d98234d9"));
t = 550
console.log(api("dwsd4894d98234d9"));
