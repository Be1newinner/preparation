import { RateLimitInMemoryCache } from "./inMemCache.ts";
import type { InMemoryCache } from "./inMemCache.ts"

interface RateLimitResult {
    allow: boolean;
    retryAfterMs: number;
}

type Clock = number;

interface RateLimiter {
    allow(clientId: string): RateLimitResult;
}

export interface SlidingLogLimiterConfig {
    maxRequests: number;
    windowMs: number
}

export class SlidingLogLimiter implements RateLimiter {
    maxRequests: number;
    windowMs: number;
    store: InMemoryCache;
    currentTime: Clock;

    constructor(config: SlidingLogLimiterConfig, currentTime?: Clock) {
        const maxRequests = config.maxRequests;
        const windowMs = config.windowMs;
        this.maxRequests = maxRequests;
        this.windowMs = windowMs;
        this.store = new RateLimitInMemoryCache();
        this.currentTime = currentTime || Date.now()
    }
    allow(userId: string): RateLimitResult {
        const totalRequests = this.store.requestsLength(userId);
        const requests = this.store.getRequests(userId);

        if (totalRequests >= this.maxRequests) {
            if (requests[0] + this.windowMs <= this.currentTime) {
                this.store.lPopRequest(userId);
                this.store.pushRequest(userId);
                return {
                    allow: true,
                    retryAfterMs: 0
                };
            } else {
                return {
                    allow: false,
                    retryAfterMs: requests[0] + this.windowMs - this.currentTime
                };
            }
        }

        this.store.pushRequest(userId);

        return {
            allow: true,
            retryAfterMs: 0
        };
    }
}