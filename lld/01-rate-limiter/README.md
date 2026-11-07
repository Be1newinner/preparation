# 01 · Rate Limiter
> Last reviewed: 2026-10-18 22:49 (attempt 2) · files covered: demo.ts, src/config.ts, src/db.ts, src/middleware.ts, src/service.ts, src/types.ts · Status: in progress

## The question
*"Design an in-process rate limiter for our API. A client may make at most N requests per window. Calls over the limit are rejected, and the caller is told when to retry. We'll add more algorithms later."*

- `allow(clientId)` → allowed or not, plus `retryAfterMs` when rejected.
- Module 1 rule: one config for everyone (e.g. 5 requests / 10 s, fixed window). Clients are independent.
- Time comes from an injected clock (deterministic demo). Invalid config (limit ≤ 0, window ≤ 0) is rejected at construction.
- **Out of scope for now:** distributed limiting across servers, persistence, HTTP middleware. Later modules may add them.
- Source: [backend build list #1](../../interviews/system-design/lld/backend-builds.md) (Strategy pattern, time-based state). Related SD story: [API rate limiter: token bucket in Redis](../../interviews/system-design/stories/2026-10-15-api-rate-limiter-token-bucket.md).

## Modules
| # | Date | Module | Mode | Verdict | Time |
|---|---|---|---|---|---|
| 1 | 2026-10-18 (assigned 10-17) | One client rule, fixed window, `retryAfterMs`, injected clock | New | ❌ Wrong / incomplete (attempt 2 closer) | ~23 min + ~29 min fixes (file times 21:55 → 22:49) |
| 1 (attempt 3) | 2026-10-19 | Same module: make all 4 done-when checks print, then the strategy + clock seam | Carry-over | ⬜ pending (not attempted 10-19, 10-20) | 30 min planned |
| 1 (carried) | 2026-10-26 | Same module: run the demo as-is and log the first error line, then the 4 done-when labels, then the seam | Carry-over | ⬜ not attempted → 10-27 | 30 min planned |
| 1 (core step) | 2026-10-27 | Same module, smallest runnable step (D20): `node demo.ts` prints one result line, no error | Carry-over | ⬜ not attempted → 10-28 | 20 min planned |
| 1 (core step) | 2026-10-28 | Same step as 10-27 (optional block on a re-entry day) | Carry-over | ⬜ pending | 20 min planned |
| 1 (core step) | 2026-11-02, 2026-11-03, 2026-11-04, 2026-11-07 | Same step, same session row (one class at a time): 5-min run step first (D24 → from 11-07 D28: run it and paste the output into the `/dsa-teacher` chat, question-only), then fix until one result line prints. Lesson builder checked 11-01 23:00, 11-03 19:00, 11-04 15:00 and 11-07 12:00: still stops at the first import in `src/db.ts` (source files unchanged since 10-28) | Carry-over | ⬜ pending | 30 min planned (25 on 11-07) |

## Design (as built, module 1, attempt 2)
- Entities: none. Per-client state is a plain object `memory: { [clientId]: number[] }` (a log of up to 5 request timestamps, oldest first) in `src/db.ts`.
- Services / strategies / repositories: `rateLimiter(clientId, nowMs)` in `src/service.ts` (sliding log: full log + oldest still inside the window → reject) reads module-level config and the global `memory`. `allow(clientId)` in `src/middleware.ts` passes a time read **once at import** (`Date.now()`).
- Seams for extension: none yet. The algorithm, the storage and the config are all hard-wired inside `allow`, so a 2nd algorithm means editing it.
- Patterns used: none (procedural). The time is passed in as a parameter (a start toward an injected clock).

## File map
| File | What's in it (1 line) |
|---|---|
| `demo.ts` | `allow("ABC")` once, `allow("ABC2")` 6×, prints each result |
| `src/config.ts` | `windowTime = 10` (comment now says ms; the requirement is 10 s) and `request_limit_per_window = 5` |
| `src/db.ts` | Global `memory` object, the per-client timestamp arrays |
| `src/middleware.ts` | `allow(clientId)` → `rateLimiter(clientId, injectedTimeInMs)`; the time is a module-level `Date.now()` captured once |
| `src/service.ts` | `rateLimiter(clientId, nowMs)`: new client → store `[now]`; log full and `log[0] + window < now` → drop oldest, push; full otherwise → reject with `now - allowedAt`; not full → push |
| `src/types.ts` | `memoryStore` interface (a literal key named `string`, not an index signature) and `allowResponse` |

## Module records
### Module 1: one rule, fixed window, retryAfterMs, injected clock (2026-10-18, New, ❌ Wrong / incomplete)
- **What was asked:** `allow(clientId)` → `{ allowed, retryAfterMs? }`; 5 req / 10 s fixed window; clients independent; injected clock; invalid config throws at construction. Done when `node demo.ts` prints: A 5× allowed then 1× rejected with `0 < retryAfterMs ≤ window`; B allowed on the same tick; A allowed after the window; `limit = 0` throws.
- **What I did / how:** a function-first design: global config + global store + one `allow` function. Per client it keeps an array of the last `limit` timestamps; it allows when `log[limit-1] + windowTime < now`, then drops the oldest and pushes `now`. That's a sliding-log idea, not the fixed window that was asked for.
- **Performance:** ~23 min (under 45). Self-score: not given yet. Review score: 1/5. Hints used: unknown (ask). `node demo.ts` does not run. None of the 4 done-when checks print.
- **Issues & mistakes** (each checked in Node 24.19.0 on a scratch copy):
  1. **Doesn't run.** Imports have no `.ts` extension (`ERR_MODULE_NOT_FOUND`), and type-only names are imported as values (`import {memoryStore}` → "does not provide an export named"; Node strips types, so use `import type`).
  2. **Crashes on a new client.** `memory["ABC"]` is `undefined` → `TypeError: Cannot read properties of undefined (reading '4')` on the very first call.
  3. **Never allows anything** (even after pre-creating `memory.A = []`). `log[4]` is `undefined` until 5 timestamps exist → `undefined + 10 = NaN` → `NaN < now` is false → rejected. Timestamps are only pushed when allowed, so it can never fill. A at t0..t0+6 → 7× `{allowed:false, retryAfterMs:null}` (NaN serialises as null).
  4. **Units mixed.** `windowTime = 10` (seconds) is added to a millisecond timestamp → the window is 10 ms, not 10 s.
  5. **`retryAfterMs` is an absolute time** (`nextRequestAllowedAt`), not "ms to wait". It should be `allowedAt - now`.
  6. **Wrong element for a sliding log anyway.** The array is oldest-first, so `[limit-1]` is the *newest* request. A sliding log frees a slot when the *oldest* of the last N leaves the window.
  7. **Fixed window not implemented.** Asked for fixed window; built a (broken) sliding log.
  8. **No seams.** No class, no rule entity, no strategy interface, global mutable state. "We'll add more algorithms later" needs a 2nd algorithm to plug in without editing `allow`. A second limiter with a different rule can't exist (config is global).
  9. **No config validation** (limit ≤ 0, window ≤ 0 accepted).
  10. **Types:** `interface memoryStore { string?: number[] }` declares a key literally named `"string"`. An index signature is `{ [clientId: string]: number[] }` or a `Map<string, number[]>`. Type names in PascalCase; `request_limit_per_window` is snake_case among camelCase.
  11. **Demo is not a demo.** One call with `Date.now()`, nothing printed, not deterministic, no requirement comments.
- **Why I made it (AI's inference, not confirmed):** skipped the 10-minute requirements/entities step and started from the function body, the way an Express handler is written (globals + one function). "Window" was pictured as "the last 5 requests" (a log) instead of the fixed window the prompt specified. The demo was never run, so the crash and the NaN were never seen. Units weren't written into the names (`windowTime` vs `windowMs`).
- **How I fixed it / what to do next time:** (not fixed yet) (1) Run `node demo.ts` after every file. (2) Units in names: `windowMs`, `nowMs`. (3) Write the per-client state for the *asked* algorithm first, as a comment. (4) Entities + one interface before any logic.
- **Attempt 2 (same day, 22:20 → 22:49, after the review):**
  - *Fixed:* moved into `lld/01-rate-limiter/`; `.ts` import extensions; new client handled (`!(clientId in memory)`); the check now uses the **oldest** entry `log[0]` (a correct sliding-log rule); demo prints results.
  - *Still broken (checked on a scratch copy, Node 24.19.0):*
    1. **Still doesn't run:** `import {memoryStore}` / `{allowResponse}` must be `import type` (db.ts, service.ts, middleware.ts). `node demo.ts` → "does not provide an export named 'memoryStore'".
    2. **`retryAfterMs` is negative:** `now - allowedAt` is reversed. A ×6 at t0..t0+5 → 6th `{allowed:false, retryAfterMs:-5}`.
    3. **Off by one at the boundary:** `allowedAt < now` rejects at exactly `allowedAt` with `retryAfterMs: 0` (A at t0+10 → `{allowed:false, retryAfterMs:0}`). "Wait 0 ms" and "rejected" contradict each other; use `now >= allowedAt`.
    4. **Window is still 10 ms:** the comment changed to "in ms" but the value didn't. Requirement: 10 s = `10_000` ms. 5 calls at t0 then one at t0+5000 → allowed (should be rejected).
    5. **Clock frozen, not injected:** `Date.now()` is read once when `middleware.ts` loads, so every call has the same time. The demo can't move time forward, so done-when 3 ("A allowed after the window") can't be shown.
    6. Still a sliding log, not the asked fixed window (state per client: up to N timestamps vs 2 numbers). Fine as a choice **if said out loud** with the trade-off; here it wasn't.
    7. Unreachable code after the if/else (service.ts lines 42–44); `retryAfterMs: 0` on allowed responses (omit it).
    8. Unchanged from attempt 1: no class / strategy interface / rule entity, global state, no config validation, `{ string?: number[] }` type, snake_case name, `middleware.ts` isn't middleware (it's where the clock lives).
  - *Why (AI's inference):* fixed the listed symptoms one by one without re-running all 4 done-when checks; the units fix went into the comment instead of the value.
- **Interviewer's next question:** held until module 1 passes (D11). Current design would **not** survive "add a second algorithm": it needs edits to `allow`, config and the store.

## Open issues / next modules
- Module 1 redo (same module) before any extension.
