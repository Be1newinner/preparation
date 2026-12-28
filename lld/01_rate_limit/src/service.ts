import { RateLimitInMemoryCache } from "./inMemCache.ts";
import type { Clock, InMemoryCache } from "./inMemCache.ts"

export interface RateLimitResult {
    allow: boolean;
    retryAfterMs: number;
    remaining: number
}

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
    clock: Clock;

    constructor(config: SlidingLogLimiterConfig, currentTime: Clock = Date.now) {
        const maxRequests = config.maxRequests;
        const windowMs = config.windowMs;
        this.maxRequests = maxRequests;
        this.windowMs = windowMs;
        this.store = new RateLimitInMemoryCache();
        this.clock = currentTime
    }
    allow(userId: string): RateLimitResult {
        const totalRequests = this.store.requestsLength(userId);
        const requests = this.store.getRequests(userId);

        if (totalRequests >= this.maxRequests) {
            while (requests[0] + this.windowMs <= this.clock()) {
                this.store.lPopRequest(userId);
            }

            if (totalRequests < this.maxRequests) {
                this.store.pushRequest(userId, this.clock);
                return {
                    allow: true,
                    retryAfterMs: 0,
                    remaining: this.maxRequests - totalRequests
                };
            }

            return {
                allow: false,
                retryAfterMs: requests[0] + this.windowMs - this.clock(),
                remaining: 0
            };

        }


        this.store.pushRequest(userId, this.clock);
        return {
            allow: true,
            retryAfterMs: 0,
            remaining: this.maxRequests - totalRequests
        };
    }
}