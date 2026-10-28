> ⚠️ **Frozen on 2026-10-28.** This data now lives in the prep app's database (dashboard: http://localhost:3000, LLD / HLD sections). Read and write it through the API (`.claude/prep-api.md`); edits here are ignored. Kept only until it's deleted.

# LLD Progress Tracker

> **Read this first, before opening any project.** It is the one-page summary of every LLD module: what was asked, whether it was correct, what went wrong. Most questions ("what's next?", "what keeps going wrong?", "which modules are weak?") are answered here without opening a project.
> Need more detail on one project → read its `README.md` (the full record). Open code **only** if the README can't answer the question or files changed after its *Last reviewed* line (see [README.md](README.md#reading-rule-save-tokens)).

## Overall Summary

| Projects started | Projects done | Modules assigned | ✅ Interview-ready | 🟡 Works, but … | ❌ Wrong / incomplete | ⬜ Skipped / pending | Avg self-review |
|---|---|---|---|---|---|---|---|
| 1 | 0 | 6 | 0 | 0 | 1 | 5 | — (not given yet) |

## Module log

One row per module per day. The lesson builder adds the row (Status `⬜ assigned`); `/day-review` or a review session fills the rest.

| # | Date | Project | Module (the question in a few words) | Mode | Time | Verdict | Self / Review score | Main issue (one line) | Learning § |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 2026-10-17 (built 10-18) | [01 · Rate Limiter](01-rate-limiter/README.md) | `allow(clientId)` with one fixed-window rule, `retryAfterMs`, injected clock, config validation | New | ~23 + 29 min | ❌ Wrong / incomplete (attempt 2: closer) | — / 2 | Attempt 2 fixed imports, new client, oldest-entry check; still: `import type` missing (doesn't run), `retryAfterMs` negative, window 10 ms not 10 s, clock frozen at import, no class/strategy seam | §1, §2, §3 |
| 2 | 2026-10-19 | [01 · Rate Limiter](01-rate-limiter/README.md) | Module 1, attempt 3: same prompt; all 4 done-when checks must print, then the strategy + clock seam | Carry-over (30 min) | — | ⬜ not attempted (nothing logged 10-19 → carried to 10-20) | — | — | — |
| 3 | 2026-10-20 | [01 · Rate Limiter](01-rate-limiter/README.md) | Module 1, attempt 3 (carried again): same prompt; start by writing the 4 done-when lines as demo labels, then make each print | Carry-over (30 min) | — | ⬜ not attempted (nothing logged 10-20…10-24; no lessons built 10-21…10-24) → Mon 10-26 | — | — | — |
| 4 | 2026-10-26 | [01 · Rate Limiter](01-rate-limiter/README.md) | Module 1 (carried over): same prompt; first run the demo as-is and log the first error line, then the 4 done-when labels, then the seam | Carry-over (30 min) | — | ⬜ not attempted (nothing logged 10-26) → Tue 10-27 | — | — | — |
| 5 | 2026-10-27 | [01 · Rate Limiter](01-rate-limiter/README.md) | Module 1, smallest runnable step (D20 core): `node demo.ts` prints one result line with no error | Carry-over (20 min) | — | ⬜ not attempted (nothing logged 10-27) → Wed 10-28 | — | — | — |
| 6 | 2026-10-28 | [01 · Rate Limiter](01-rate-limiter/README.md) | Module 1, smallest runnable step (D20 core, same as row 5): `node demo.ts` prints one result line with no error | Carry-over (20 min, optional block on a re-entry day) | — | ⬜ pending | — | — | — |

Verdicts: **✅ Interview-ready** (works, edge cases, extensible, clean names) · **🟡 Works, but …** (say what: god class, if/else instead of a seam, no edge cases, over time) · **❌ Wrong / incomplete** · **⬜ Skipped / pending**.

## Recurring LLD mistakes

Same idea as `interviews/dsa/learnings.md`: a new kind of mistake gets a numbered section; a repeat adds the module to the existing one and says **"pattern repeated (Nth time: …)"**.

| § | Mistake | Seen in (project · module) | The rule |
|---|---|---|---|
| 1 | **Never ran the demo.** Submitted code that doesn't start (no `.ts` import extensions, type imported as a value) and crashes on the first call (`memory[newId]` undefined), so the `NaN` logic bug was never seen. | 01 Rate Limiter · m1 (attempt 1 and **again in attempt 2**: still doesn't start) | Run `node demo.ts` after every file. The done-when lines are the test: no printed output = not done. Handle "first time I see this key" on the first line that touches the store. |
| 2 | **Code before entities / seams.** Globals + one function; the prompt's "we'll add more algorithms later" didn't produce an interface. Also built a different algorithm (sliding log) than asked (fixed window). | 01 Rate Limiter · m1 | First 10 min: requirements as comments → entities (who owns what state) → the one interface the extension sentence asks for. Re-read the prompt's algorithm name before writing state. |
| 3 | **Units not in names.** `windowTime = 10` (s) added to a ms timestamp; `retryAfterMs` returned an absolute time instead of a duration. | 01 Rate Limiter · m1 (attempt 2: comment changed to "ms", value stayed 10; `retryAfterMs` sign reversed) | Put the unit in every time name (`windowMs`, `nowMs`, `retryAfterMs` = a duration). Convert once, at the config boundary. |

## Up next

- 01 · Rate Limiter · **module 1** (carried over) → Wed 2026-10-28 (row 6, in the re-entry day's optional block), as its D20 core: the demo runs and prints one line. Next steps, one per 🧱 day: the 4 done-when checks print right → the strategy + clock seam (Week 3 Days 2–3, Thu 10-29 → Fri 10-30). After it passes: module 2, per-route rules for one client. Week 3 reps (D16 format) on Sat 10-31, Mon 11-02, Tue 11-03.
