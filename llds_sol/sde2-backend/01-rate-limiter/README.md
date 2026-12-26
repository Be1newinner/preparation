# 01 · Rate Limiter

> Spoiler: this is the problem you're building now in `lld/01_rate_limit`. Finish your version first, then compare.

## The question
Limit each client to N requests per time window. Say how long a blocked client must wait. More algorithms will be added later.

## Design
- `RateLimiter` (interface): `allow(clientId) → { allowed, remaining, retryAfterMs }`. **This is the seam.**
- One class per algorithm, each owning its own per-client state.
- `createRateLimiter(rule, clock)`: the only place that knows all algorithms. `Rule` is a union, so a missing case is a type error.

| Algorithm | Memory per client | Strength | Weakness |
|---|---|---|---|
| Fixed window | O(1) | simplest | up to 2x the limit around a boundary |
| Sliding log | O(limit) | exact | memory |
| Token bucket | O(1) | allows controlled bursts | burst up to capacity |

## Invariant
Every path that allows a request records it. `retryAfterMs` is a duration, and a call after exactly that wait succeeds.

## Trade-offs to say
- In memory means per process. With several servers, move the state to Redis and make check + record atomic (Lua script).
- Idle clients stay in the map. In production, expire them (Redis TTL, or a periodic sweep).

## Now add X
- **Sliding window counter:** a new class + one union member + one `case`.
- **Different limits per plan:** a map of plan → limiter in front; no limiter changes.

## Say it out loud
"The algorithm will change, so it sits behind one interface. Each limiter owns its per-client state, and time is injected so I can test expiry without sleeping. I'd default to token bucket because it's O(1) and handles bursts."
