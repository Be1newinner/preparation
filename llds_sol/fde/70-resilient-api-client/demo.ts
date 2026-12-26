import { check, checkRejects } from "../../shared/check.ts";
import { FakeClock } from "../../shared/clock.ts";
import { ApiClient } from "./src/api-client.ts";
import { CircuitBreaker } from "./src/circuit-breaker.ts";
import type { HttpResponse, Transport } from "./src/http.ts";
import { RetryPolicy } from "./src/retry-policy.ts";

const reply = (status: number, headers: Record<string, string> = {}): HttpResponse => ({ status, headers, body: null });

/** A vendor that gives these answers in order, then 200s. */
function setUp(answers: (HttpResponse | Error)[], failureThreshold = 10) {
  const clock = new FakeClock();
  const waitsMs: number[] = [];
  let calls = 0;
  const transport: Transport = async () => {
    const answer = answers[calls++] ?? reply(200);
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const client = new ApiClient({
    transport,
    retryPolicy: new RetryPolicy({ maxAttempts: 3, baseDelayMs: 100, maxDelayMs: 1000 }, () => 1),
    breaker: new CircuitBreaker(failureThreshold, 5000, clock),
    clock,
    sleep: async (ms) => void waitsMs.push(ms),
    timeoutMs: 20,
    maxWaitMs: 60_000,
  });
  return { client, clock, waitsMs, calls: () => calls };
}
const get = { method: "GET", path: "/orders" } as const;
const post = { method: "POST", path: "/orders", body: {} } as const;

const flaky = setUp([reply(503), new Error("socket closed")]);
check("a flaky GET succeeds on the third try", (await flaky.client.send(get)).status, 200);
check("backoff doubles", flaky.waitsMs, [100, 200]);

const down = setUp([reply(500), reply(500), reply(500)]);
await checkRejects("gives up after maxAttempts", () => down.client.send(get), /500/);
check("exactly 3 calls", down.calls(), 3);

const badRequest = setUp([reply(400)]);
await checkRejects("a 400 isn't retried", () => badRequest.client.send(get), /400/);
check("one call", badRequest.calls(), 1);

const limited = setUp([reply(429, { "retry-after": "7" })]);
await limited.client.send(post);
check("a 429 waits as long as Retry-After says", limited.waitsMs, [7000]);
const farAway = setUp([reply(429, { "retry-after": "3600" })]);
await checkRejects("but not for an hour", () => farAway.client.send(get), /429/);

const unsafe = setUp([reply(500)]);
await checkRejects("a plain POST isn't repeated after a 500", () => unsafe.client.send(post), /500/);
const safe = setUp([reply(500)]);
check("with an idempotency key it is", (await safe.client.send({ ...post, idempotencyKey: "k1" })).status, 200);

const broken = setUp([reply(500), reply(500)], 2);
await checkRejects("the circuit opens after 2 failures", () => broken.client.send(get), /Circuit open/);
await checkRejects("and the vendor isn't called", () => broken.client.send(get), /Circuit open/);
check("still 2 calls", broken.calls(), 2);
broken.clock.advance(5000);
check("after a pause one trial call closes it", (await broken.client.send(get)).status, 200);

const keepAlive = setTimeout(() => {}, 1000); // AbortSignal.timeout doesn't keep Node running
const hanging = new ApiClient({
  transport: (_request, signal) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason))),
  retryPolicy: new RetryPolicy({ maxAttempts: 1, baseDelayMs: 1, maxDelayMs: 1 }),
  breaker: new CircuitBreaker(10, 5000, new FakeClock()),
  clock: new FakeClock(),
  sleep: async () => {},
  timeoutMs: 20,
  maxWaitMs: 1000,
});
await checkRejects("a hanging call times out", () => hanging.send(get), /timeout/i);
clearTimeout(keepAlive);
