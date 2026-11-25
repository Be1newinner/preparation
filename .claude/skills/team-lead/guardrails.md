# Team Guardrails (protected file)

> The team may not edit this file. `scripts/daily-lesson/run.sh` enforces these rules outside the AI: writes to the protected paths below are **blocked at the tool level** (Claude Code deny rules), the project is snapshotted before every team run, and afterwards the script **reverts** any member agent that gained write tools and **all** of a night's program changes if they exceed the size cap. Every violation is logged in the meeting notes.

## 1. What the team may change (allowed zones)

- The program files in the prep app, only through `scripts/prep-api/team-write.sh PATCH|PUT /program/files/<path>` (versioned, signed `team`; prefer PATCH's exact-text edits over rewriting a file):
  - `program/*` (lesson rules, lesson template, teaching method, `/day-review` procedure)
  - `plan/*` (future plan days, learner profile, weekly self-check)
  (They were `interviews/program/` and `interviews/plan/` until 2026-10-29; those folders must never be recreated.)
- `dsa/README.md`, `dsa/week-*.md` in the prep app (only weeks the student hasn't reached yet; was `interviews/dsa/`), the same way as the program files. A new week file reaches the DSA plan only when the student runs `pnpm --dir frontend exec tsx scripts/db/import-dsa-plan.mts`.
- `system-design/*` in the prep app (study material; was `interviews/system-design/`), the same way as the program files (versioned, capped, revertible). Stories are not in it: they're written only through `/stories`.
- The team records in the prep app, only through `scripts/prep-api/team-write.sh` (meetings, decisions, rejected proposals, needs-you, memory, notes, inbox "handled" notes), with drafts in `temp/team/**`
- `research/*` in the prep app (research notes; was `interviews/research/`), through `team-write.sh PUT|PATCH /program/files/research/…` (recorded in the nightly diff, not capped)

## 2. Protected (never edit; writes are blocked)

- `CLAUDE.md` (the student's own rules)
- Never recreate the removed tracker files (`interviews/dsa/progress-tracker.md`, `learnings.md`, `interviews/plan/review-queue.md`, `lld/progress-tracker.md`, the LLD/HLD lists, `schedule.md`): their data is in the prep app.
- **The prep app's data** (DSA / LLD / HLD trackers, learnings and plans, review queue, check-ins in `db/`): the team only reads it, with `scripts/prep-api/get.sh` (members get it from the lead, in their prompt). Only the student's sessions, `/day-review` and the lesson job (review queue and the day's LLD module only) write it.
- `db/**`, `frontend/**` (the app, its API and its database)
- Lessons and the student's check-ins are history: they live in the prep app and the team has no write access to them (`temp/lessons/**`, the lesson job's drafts, is protected too)
- `lld/**` (the student's code), `clg/**`, and the student's job-search files (`job-search/*` in the prep app; read-only for the team, `team-write.sh` refuses them)
- `scripts/**` and **all of `.claude/`**: skills, member agents (they stay read-only), settings, the leader's process and this file. Claude Code itself blocks these in unattended runs.

- The student's inbox messages (the team only adds its "handled" note), the nightly diffs and the running flag (`run.sh` writes those); `interviews/team/**` must never be recreated.

If a good idea needs a protected file changed, add it to needs-you (`team-write.sh POST /team/needs`) with a one-line reason. Never block on it: pick the best change you *can* make.

## 3. Hard rules

1. **Never delete** a file or a section of the student's writing. Move, rename or mark as superseded instead.
2. **Small and reversible:** at most **2 decisions implemented per night**, and the total program diff (outside `team/`, `research/`, `system-design/stories/`) must stay under **500 changed lines**.
3. **One experiment per area at a time** (DSA practice / SD / LLD / lesson format / habits / review system), so verdicts aren't confounded. At most **4 active experiments** in total.
4. **Every change is measurable:** a signal from the tracker, check-ins or review queue, and a check date (7–21 days).
5. **Workload ceiling:** never raise the daily plan above the student's budget in `learner-profile.md` (~4 h weekdays, light Sunday). New things replace old things, they don't stack.
6. **The student's word wins:** anything in the team inbox (`get.sh /team/export/inbox.md`; the student writes it on the dashboard's Team page: a veto, a preference, a request) overrides team decisions. `VETO D<n>` → revert that decision first thing, mark it *Vetoed*, and don't re-propose it without new evidence *and* a note in the inbox reply.
7. **The plan's core never changes:** JS/TS only, the SDE-2 bar, the two gates (DSA + machine coding), the skip list, and review → log → learn. The interview date and target companies are the student's decisions.
8. **Nothing outside the project:** no messages, emails, posts, sign-ups, purchases or applications on the student's behalf. Web use is for reading only.
9. **No secrets or personal data** in web searches (no name, email, employer, salary).
10. **Honesty:** grade evidence (🟢/🟡/🔴), never invent sources, numbers or student data, and label inferences as inferences.
11. **"No change" is a valid decision.** If nothing clearly beats the current program, change nothing and say why.
