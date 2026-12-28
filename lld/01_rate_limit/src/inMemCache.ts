export type Clock = () => number;

interface InMemoryCache {
    store: Map<string, number[]>;
    pushRequest(clientId: string, nowMs: Clock): void;
    lPopRequest(clientId: string): void;
    requestsLength(clientId: string): number;
    getRequests(clientId: string): number[]
}

class RateLimitInMemoryCache implements InMemoryCache {
    store: Map<string, number[]>;
    constructor() {
        this.store = new Map<string, number[]>();
    }

    // Add request in the end of array
    pushRequest(clientId: string, nowMs: Clock): void {
        const request = this.store.get(clientId) ?? [];
        request.push(nowMs());
        this.store.set(clientId, request)
    }

    getRequests(clientId: string): number[] {
        return this.store.get(clientId) || [];
    }

    // remove request from the start of array
    lPopRequest(clientId: string): void {
        const request = this.store.get(clientId) ?? [];
        request.splice(0, 1);
        this.store.set(clientId, request)
    }

    requestsLength(clientId: string): number {
        return this.store.get(clientId)?.length || 0;
    }
}



export { RateLimitInMemoryCache };
export type { InMemoryCache }