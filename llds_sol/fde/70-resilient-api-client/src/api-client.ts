import type { Clock } from "../../../shared/clock.ts";
import type { CircuitBreaker } from "./circuit-breaker.ts";
import { HttpError, type HttpRequest, type HttpResponse, type Transport } from "./http.ts";
import type { RetryPolicy } from "./retry-policy.ts";

export interface ApiClientDeps {
  transport: Transport;
  retryPolicy: RetryPolicy;
  breaker: CircuitBreaker;
  clock: Clock;
  sleep: (ms: number) => Promise<void>;
  timeoutMs: number;
  /** Waits longer than this are given up on, so a caller never hangs for an hour. */
  maxWaitMs: number;
}

export class ApiClient {
  private readonly deps: ApiClientDeps;

  constructor(deps: ApiClientDeps) {
    this.deps = deps;
  }

  /** Resolves with a 2xx/3xx response, or throws the last error. */
  async send(request: HttpRequest): Promise<HttpResponse> {
    const { retryPolicy, clock, sleep, maxWaitMs } = this.deps;
    for (let attempt = 1; ; attempt++) {
      const { response, error } = await this.attempt(request);
      if (response && response.status < 400) return response;

      const failure = error ?? new HttpError(response!.status);
      if (attempt >= retryPolicy.maxAttempts || !this.canRetry(request, response)) throw failure;
      const delayMs = retryPolicy.delayMs(attempt, response, clock.nowMs());
      if (delayMs > maxWaitMs) throw failure;
      await sleep(delayMs);
    }
  }

  private canRetry(request: HttpRequest, response: HttpResponse | null): boolean {
    const { retryPolicy } = this.deps;
    if (response?.status === 429) return true; // refused before doing any work, so always safe
    if (response && !retryPolicy.isRetryableStatus(response.status)) return false;
    return retryPolicy.isSafeToRepeat(request);
  }

  private async attempt(request: HttpRequest): Promise<{ response: HttpResponse | null; error: unknown }> {
    const { breaker, transport, timeoutMs } = this.deps;
    breaker.beforeCall(); // outside the try: an open circuit must not be retried or counted
    try {
      const response = await transport(request, AbortSignal.timeout(timeoutMs));
      // A 4xx is our mistake, not a sick vendor
      if (response.status >= 500) breaker.onFailure();
      else breaker.onSuccess();
      return { response, error: null };
    } catch (error) {
      breaker.onFailure();
      return { response: null, error };
    }
  }
}
