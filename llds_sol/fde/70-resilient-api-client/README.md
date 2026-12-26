# 70 · Resilient API Client

## The question
A customer's vendor API is flaky: timeouts, 500s and rate limits. Wrap it so the rest of the app can rely on it.

## Design
- `Transport`: the raw call (`fetch` in production), injected.
- `RetryPolicy`: what to retry and how long to wait. No I/O.
- `CircuitBreaker`: stops calling a vendor that keeps failing.
- `ApiClient`: joins them.

## The key question: is it safe to repeat?
| Failure | GET / PUT / DELETE | POST / PATCH |
|---|---|---|
| 429 | retry | retry (refused before any work) |
| 500, 502, 503, 504, timeout | retry | **only with an idempotency key** |
| other 4xx | never | never |

After a timeout you don't know whether the order was created. Repeating a plain POST can create two.

## Why jitter
If 1,000 clients fail together and all wait 200 ms, they hit the vendor together again. A random wait spreads them out.

## Trade-offs to say
- `Retry-After` beats our own backoff, but has an upper limit so a request never hangs for an hour. Longer waits belong in a background job.
- The breaker counts 5xx and network errors, not 4xx: those are our bugs.
- Breaker state is per process. That's usually fine.

## In Python
Code in `python/`. Run it with `python3 fde/70-resilient-api-client/python/demo.py`.

- `asyncio.timeout()` cancels the call for you, so the transport needs no signal.
- `CancelledError` isn't an `Exception`. Without its own branch, a cancelled trial call would block the circuit forever.
- `TimeoutError()` has no text, so log its type.
- With a library: `httpx` for the calls, `tenacity` for the retries.

## Now add X
- **Our own rate limit:** a token bucket awaited before `transport` (see problem 01).
- **Logging and metrics:** wrap `Transport`, no change to the client.

## Say it out loud
"Before retrying I ask two things: can it help, and is it safe to repeat? Then I wait with backoff and jitter, respect Retry-After, and open a circuit breaker so we don't hammer a vendor that's down."
