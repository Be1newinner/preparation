# Prep app API: how skills read and write data

The prep web app (`frontend/`: Next.js dashboard + its API in `frontend/server/`, started with `pnpm dev` at the repo root) owns the
structured data that used to live in markdown tables. **When a feature is in the app, use its
API, not the old file.** The old files were removed on 2026-10-28 (commit 6418e0c has them);
don't recreate them.

| Data | Source of truth | Old file (removed) |
|---|---|---|
| DSA tracker: week tables, trials, retention log | `/api/v1/dsa/*` | `interviews/dsa/progress-tracker.md` |
| DSA learnings | `/api/v1/dsa/learnings` | `interviews/dsa/learnings.md` |
| DSA plan: weeks, day themes + focus notes, problems | `/api/v1/dsa/plan` | `interviews/dsa/week-*.md` (still the source for new weeks: `pnpm --dir frontend exec tsx scripts/db/import-dsa-plan.mts`) |
| LLD: plan (all builds: backend, frontend, FDE), tracker (sessions), learnings | `/api/v1/design/lld/*` | `lld/progress-tracker.md`, `interviews/system-design/lld/*-builds.md` |
| HLD (backend): plan (14 systems), tracker (sessions), learnings | `/api/v1/design/hld/*` | `interviews/system-design/hld/*.md`, `schedule.md` |
| Frontend system design: plan (12 systems), tracker (sessions), learnings (a separate round from HLD, since 2026-11-01) | `/api/v1/design/fsd/*` | the frontend rows of the old HLD plan |
| Spaced review queue (Leitner cards) | `/api/v1/review/*` | `interviews/plan/review-queue.md` |
| Evening check-ins | `/api/v1/check-ins/*` | the "🌙 Tonight's check-in" section of a lesson |
| Daily lessons | `/api/v1/documents/lessons/*` (see Documents) | `interviews/days/*.md`, `today.md` |
| Team: inbox, decisions, rejected proposals, needs-you, meetings, memory, nightly diffs | `/api/v1/team/*` (see Team) | `interviews/team/**` |
| Concept chapters with questions and answers (Concepts tab of DSA, LLD, HLD, Frontend SD, Python, Node.js; Databases) | `/api/v1/concepts/*` (see Concepts) | — |
| Whiteboards (Excalidraw boards for HLD / frontend SD diagrams; Mermaid blocks in any page open onto one) | `/api/v1/boards` (see Boards) | — |
| Program files: lesson / check-in rules, lesson template, teaching method (`program/*`), 12-week plan, weeks, learner profile, weekly self-check (`plan/*`) | `/api/v1/program/*`, versioned (see Program files) | `interviews/program/**`, `interviews/plan/**` |
| Job search: resume checklist, referral outreach, applications, behavioral prep (the student's own) | `/api/v1/program/files/job-search/*`, versioned, outside the team's zone (see Program files) | `job-search/**` |
| System design study material (README, resources, HLD/LLD guides, differentiator build) | `/api/v1/program/files/system-design/*`, versioned, in the team's zone | `interviews/system-design/**` (except stories: `/stories`) |
| The team's research notes + research log | `/api/v1/program/files/research/*`, versioned, recorded in the nightly diff, never capped or reverted | `interviews/research/**` |
| DSA week files, LLD project READMEs (long text) | markdown in the repo, synced into `/api/v1/documents` | — (still written as files) |
| Daily system design stories (log, bodies, write-ups, backlog) | `/api/v1/stories/*` | `interviews/system-design/daily-stories.md`, `stories/*.md` |
| Schedulers (systemd timers / cron for this repo) and the lesson gate (one class at a time per DSA / LLD / HLD) | `GET /api/v1/scheduler`, `GET /api/v1/scheduler/gate?date=YYYY-MM-DD` (read live, nothing stored) | — |

Dashboard: http://localhost:9121 · API: http://127.0.0.1:9121/api/v1 · API docs (Swagger): http://127.0.0.1:9121/api/docs/

## Before the first call

```bash
curl -s http://127.0.0.1:9121/api/health
```

If that fails, the prep app isn't running. In an interactive session start it in the background
with `pnpm dev` (from the repo root) and retry. Don't fall back to editing the old
markdown files.

**Unattended jobs** (nightly lesson/team) can't use curl. They use:
- `scripts/prep-api/get.sh <path>`: any GET, e.g. `scripts/prep-api/get.sh /dsa/stats`.
- `scripts/prep-api/lesson-write.sh METHOD PATH JSON_FILE`: lesson job only. Review-queue writes,
  plus assigning the day's LLD module and marking an untouched one as carried over (see its header).
- Read-only agents (no shell) can't reach the API and there are no exported copies: the team lead
  fetches what each member needs with `get.sh` and passes it in the member's prompt.

Responses are `{ "success": true, "message": "…", "data": … }`; errors are
`{ "success": false, "message": "…" }` with a 4xx status. Dates are `YYYY-MM-DD` strings.
For writes with long text, put the JSON in a file (scratchpad) and send it with
`curl -s -X <METHOD> <url> -H 'Content-Type: application/json' -d @file.json`.

## DSA

### Read

| Need | Call |
|---|---|
| Summary: solved / 166, per week and day, Up Next | `GET /api/v1/dsa/stats` |
| Re-solves due, already in the student's order (fewest re-solves, then oldest) | `GET /api/v1/dsa/due?date=YYYY-MM-DD` |
| Week tables | `GET /api/v1/dsa/weeks` |
| One problem with all its trials (by LC number) | `GET /api/v1/dsa/problems/53` |
| All learnings (`repeatCount`, `lcRefs`, `bodyMd`) | `GET /api/v1/dsa/learnings` |
| Tracker / learnings as markdown (old file shape) | `GET /api/v1/dsa/export/tracker.md`, `GET /api/v1/dsa/export/learnings.md` |

### Log a trial (CLAUDE.md "DSA help" step 2)

`POST /api/v1/dsa/problems/<lc>/attempts`

```json
{
  "name": "Pre-skip duplicates at the top of the while",
  "verdict": "Wrong Answer",
  "note": "(~9 min)",
  "session": "Re-solve 2 — 2026-10-29 (blank editor) [Result: N, timed out]",
  "date": "2026-10-29",
  "issue": "… with the failing input `[0,0,0,0]` → `[]`",
  "why": "(inferred) …",
  "fix": "…",
  "bodyMd": "- *Polish (not bugs):* …"
}
```

- `n` (trial number) defaults to the next one.
- `session`: omit for the first solve; for a re-solve, the same header text on every trial of that session.
- Verdicts: `Wrong Answer`, `Time Limit Exceeded (TLE)`, `Accepted, but …`, `Accepted, Interview-Ready`.
- Fix a logged trial: `PATCH /api/v1/dsa/attempts/<id>` with only the fields that change.

### Update the problem row and retention log

`PATCH /api/v1/dsa/problems/<lc>` with only the fields that change:

| Field | Meaning |
|---|---|
| `status` | `Pending` / `Cleared` (mark Cleared without asking once the code is correct and clean) |
| `dateSolved`, `resolveDue` | solved date, and solved + 7 days |
| `gotItCold`, `gotItColdNote` | `false` + `"took 3 trials"` if a hint, a solution or more than one trial was needed |
| `keyTakeaway` | one line |
| `expectedMinutes` | target time (new rows: Easy 15, Medium 20, Hard 30) |
| `timeTakenMinutes` | whole minutes the **last successful solve** took, first solve or re-solve. Send it every time a solve is accepted and the time is known (ask if it isn't); never for a failed attempt, never a guess |
| `solvedCold` | latest re-solve result, e.g. `"Y (re-solve 1 on 2026-10-18, 6 min)"` |
| `nextDue` | next date on the re-solve ladder (+21 / +45 / +3 days), or `"Retired"` |
| `recallCard` | e.g. `"Q30"` when a review card replaces re-solves |
| `retentionNotes` | the "Mistakes / Notes on Re-solve" text (send the whole new text) |
| `retroMd` | retrospective header bullets (date, total time, status, trial count) |

The Overall Summary and Up Next are computed: never write them. A problem not in the tracker
yet: `POST /api/v1/dsa/weeks` `{ "week": 3, "title": "…" }`, then `POST /api/v1/dsa/problems`
`{ "week", "day", "slot", "lcNumber", "title", "url", "level", "pattern" }`.

### Approved solution (one per problem)

Every problem has one stored SDE-2 solution. Show it whenever a full solution is shown or asked for; never generate a fresh one.

| Need | Call |
|---|---|
| Read it (404 = none yet) | `GET /api/v1/dsa/problems/<lc>/solution` → `{ lcNumber, title, solutionMd, solutionDate }` |
| The student asked for it and you showed it (the problem page reveals it; Cleared problems always show it) | `POST /api/v1/dsa/problems/<lc>/solution/shown` `{ "date"? }` |
| Save / replace it | `PUT /api/v1/dsa/problems/<lc>/solution` `{ "solutionMd": "…", "date": "YYYY-MM-DD" }` (date defaults to today) |

`solutionMd` format: `### Approach` → `### Invariant` → `### Code` (TypeScript block) → `### Complexity` → `### Edge cases` → `### Say it out loud`. It's also on the problem row (`solutionMd`, `solutionDate`, `solutionShownAt`; `PATCH` accepts them; list endpoints leave `solutionMd` out) and on the dashboard's problem page behind a spoiler, once the problem is Cleared or the solution was shown.

### Learnings (CLAUDE.md "DSA help" step 3)

- **New kind of mistake:** `POST /api/v1/dsa/learnings` `{ "title": "…", "bodyMd": "### The Mistake\n…\n### Why It Happened (inferred)\n…\n### The Rule\n…\n### How I Overcame It\n…", "lcRefs": [16] }`.
- **Repeat of an existing lesson:** `PATCH /api/v1/dsa/learnings/<n>` `{ "repeated": true, "appendMd": "### ⚠️ Pattern repeated (2nd time, LC 53 re-solve 1, 2026-10-25): …", "lcRefs": [53] }` (`repeated` bumps `repeatCount`; `lcRefs` are merged).

## LLD, HLD and frontend SD (`/api/v1/design/<kind>/…`, kind = `lld` | `hld` | `fsd`)

The three tracks have the same three parts: **plan** (problems: LLD builds (`track`: `backend` / `frontend` / `fde` = forward deployed engineer; `tier`: `must-do` / `common` / `warm-up` / `stretch`; no planned week = extra practice; dashboard `/lld`), HLD backend systems #1–14, frontend SD systems #1–12),
**tracker** (sessions, one per practice: an LLD module on a day, an HLD design attempt) and
**learnings** (recurring mistakes as rows: mistake → seen in → the rule).

| Need | Call |
|---|---|
| Counts by status / verdict, what's in progress, next planned | `GET …/lld/stats` |
| The plan, with status, planned week and session counts | `GET …/lld/problems` |
| Add a build (number = next; 409 if the name exists) | `POST …/lld/problems` `{ "name", "track", "testing", "tier", "notes": "Scope: …", "questionMd": "…" }`. Always send `questionMd` (see *LLD questions* below) |
| One build with its question (`questionMd`) and sessions | `GET …/lld/problems/<n>` |
| Write or fix its question | `PATCH …/lld/problems/<n>` `{ "questionMd": "…" }` |
| Its reference solution: every file of `llds_sol/*/<NN>-<name>/` plus `shared/` (`[]` = none yet), read live from the repo; dashboard `/lld/<n>` → Solution → `/lld/<n>/code_editor` | `GET …/lld/problems/<n>/solution` |
| Run its demo (the editor's Run buttons; 10 s limit). FDE solutions (#70-76) also have a Python version in `python/` | `POST …/lld/problems/<n>/solution/run?language=typescript` (default) or `python` → `{ command, output, exitCode, durationMs }` |
| Run the student's **own** LLD code (or a solution) isolated, with live output: not an API call but `node js-ts-isolation/cli.ts lld/<project>`; add `--probe '<TypeScript>'` to test a case without touching a file (see `js-ts-isolation/README.md`) | — |
| Change a build's status (`todo` / `in-progress` / `practised` / `interview-ready`) or week | `PATCH …/lld/problems/<n>` `{ "status": "practised" }` |
| Its times, in whole minutes (same for hld / fsd): target, and the last successful session (also send it when a session ends practised or interview-ready) | `PATCH …/lld/problems/<n>` `{ "expectedMinutes": 90, "timeTakenMinutes": 85 }` |
| Session log, newest first | `GET …/lld/sessions` |
| Log a session (number = next; a `todo` build becomes `in-progress`) | `POST …/lld/sessions` `{ "date", "problemNumber", "project", "projectPath", "task", "mode" }` |
| Record the result | `PATCH …/lld/sessions/<n>` `{ "verdict": "works-but", "verdictNote": "god class in RateLimiter", "timeSpent": "85 min", "selfScore": 3, "reviewScore": 2, "mainIssue": "…", "learningRef": "§2" }` |
| Recurring mistakes | `GET …/lld/learnings` |
| New kind of mistake | `POST …/lld/learnings` `{ "mistake", "seenIn", "rule" }` |
| It happened again | `PATCH …/lld/learnings/<n>` `{ "repeated": true, "appendSeenIn": "02 Notification · m2 (2nd time)" }` |
| All three as markdown | `GET …/lld/export.md` |

**LLD questions:** `questionMd` is what `/lld/<n>` shows, written the way an interviewer gives it: a short spoken prompt → **Requirements** (numbered) → **Example** (concrete input and output) → **Rules** (edge cases and limits) → **Out of scope** → a folded `<details>` with 2–3 follow-ups. Never name the pattern or the design in it. Use the stored question when assigning or mocking a build; don't invent another one. The list endpoint leaves it out.

Verdicts: `interview-ready` (✅ works, edge cases, extensible, clean names) · `works-but` (🟡 say what)
· `wrong` (❌) · `pending` (⬜ assigned) · `skipped` (⬜ not attempted, carried over).

## Daily system design stories (`/api/v1/stories`)

The app does the bookkeeping: numbering, +1 shown, the `## ✍️ My write-up` heading, status.

Every story (and backlog idea) belongs to one round: **`track: "hld"`** (backend high-level design, dashboard HLD → HLD check, `/hld/check/<n>`) or **`track: "fsd"`** (frontend system design, dashboard System design → SD check, `/fsd/check/<n>`). The check grades each round on its own rubric (backend: scale, data, failure; frontend: RADIO). Numbers are shared across both. Filter any list with `track=`: `GET /stories?track=fsd`, `GET /stories/next-repeat?track=hld`, `GET /stories/ideas?track=fsd`, `GET /documents?kind=story&track=fsd`. Set it on `POST /stories` and `POST /stories/ideas` (if left out: a category / topic starting with "Frontend" → `fsd`, else `hld`), on `POST /stories/own` (default `hld`), or move a story with `PATCH /stories/<n>` `{ "track" }`. The lesson gate has separate tracks `HLD` and `SD`.

| Need | Call |
|---|---|
| The log (number, date, title, takeaway, status, shownCount, lastShown, writtenAt, passedAt) | `GET /stories` · by status: `?status=skipped` (⏳) / `written` (✍️, check pending) / `passed` (✅ learnt) |
| Which story to repeat today: the oldest not passed (null = pick a new topic) | `GET /stories/next-repeat?exclude=<numbers already in today's lesson>` |
| One story with its full body | `GET /stories/<n>` |
| Repeated it | `POST /stories/<n>/shown` `{ "date" }` |
| The student wrote it up (their words, verbatim) | `POST /stories/<n>/write-up` `{ "date", "text", "feedback" }` → status written (not learnt yet) |
| HLD check (`/hld-check` skill): one graded answer | `POST /stories/<n>/checks` `{ "date", "question", "answer", "grade": "correct\|partial\|missed", "feedback" }` · all: `GET /stories/<n>/checks` |
| Where today's check stands (latest grade per question, blockers) | `GET /stories/<n>/checks/summary?date=YYYY-MM-DD` |
| Dashboard check (what the page calls; Claude CLI grades) | `GET /stories/<n>/check` · `POST /stories/<n>/check/start` · `POST …/check/write-up` `{ "text" }` · `POST …/check/answer` `{ "text" }` |
| Claude is satisfied → learnt | `POST /stories/<n>/pass` `{ "date", "note" }` → status passed. Refused unless there's a write-up and ≥ 3 questions that day, each with its latest answer `correct` |
| Own HLD (practised elsewhere; dashboard: HLD → HLD check → "Bring your own HLD"): similar-title check (titles only), review, corrected markdown, first question | `POST /stories/own` `{ "title", "text", "force"? }` → `{ status: "similar", similar }` or `{ status: "created", number }`. Stored as a story with `source: "own"` (list: `GET /stories?source=own`; the plain log and `next-repeat` are daily stories only). Checked and passed through the same `/check/*` and `/pass` calls; a pass counts as the HLD class for the lesson gate. Saved whether or not it passes |
| Its times, in whole minutes: target, and what the passed study + check took | `PATCH /stories/<n>` `{ "expectedMinutes": 45, "timeTakenMinutes": 40 }` |
| Follow-up answers asked for later | `POST /stories/<n>/append` `{ "markdown" }` |
| New story | `POST /stories` `{ "date", "title", "category", "takeaway", "content", "ideaId"? }` |
| Backlog of future topics | `GET /stories/ideas` · `POST /stories/ideas` `{ "topic" }` · `DELETE /stories/ideas/<id>` |
| Log + backlog as markdown | `GET /stories/export.md` |

Link a story from markdown as `[story](/doc/<id>)` (the `id` is in every response).

## DSA plan

`GET /api/v1/dsa/plan`: every week with its intro, each day's theme and focus note, and the
problems in plan order. A new week's file (`interviews/dsa/week-NN-*.md`) is imported with
`pnpm --dir frontend exec tsx scripts/db/import-dsa-plan.mts` (adds new weeks and problems, never touches progress).

## Review queue (Leitner)

| Need | Call |
|---|---|
| Cards due on a date (oldest due, lowest box first) | `GET /api/v1/review/cards?due=YYYY-MM-DD` |
| All cards (add `includeRetired=true` for retired ones) | `GET /api/v1/review/cards` |
| One card with its answer history | `GET /api/v1/review/cards/Q12` |
| Record an answer: the API moves the box and sets Next due (✅ up one box, 🟡/❌ → box 1, box 5 ✅ → retired) | `POST /api/v1/review/cards/Q12/results` `{ "result": "correct" \| "partial" \| "missed", "date": "…", "source": "day-review quiz" }` |
| Add a card (code defaults to the next Q number, due tomorrow) | `POST /api/v1/review/cards` `{ "cue": "…", "type": "SD", "sourceMd": "[story](/doc/<story id>)" }` |
| Put a card on hold / edit it | `PATCH /api/v1/review/cards/Q12` `{ "holdNote": "until LC 205 is solved", "nextDue": null }` |
| Dashboard practice (Practise recall page): Claude grades a typed answer against the card's notes, then records it like `/results` with `source: "dashboard practice"`; the typed `answer` and `feedback` are kept on the result row | `POST /api/v1/review/cards/Q12/grade` `{ "answer": "…" }` |
| Today's dashboard practice: cards graded today and the daily goal (10) | `GET /api/v1/review/practice` |

**Due never piles up:** once a day (first review call of the day) the API moves every card whose due day passed unanswered, same box, to the first day from today with room; a day holds at most 10 cards (marker `review.last-rollover`). So `?due=<today>` is today's whole deck, never a backlog.

Cards graded on the dashboard already moved box that day: a quiz or warm-up should pick cards still due (`?due=`), not re-grade those. Their answers and feedback (`GET /api/v1/review/cards/Q12` → `results`) show what the student got wrong.
| "Last processed check-in" marker | `GET` / `PUT /api/v1/review/state/review.last-processed-check-in` `{ "value": "2026-10-28 (…)" }` |

Never compute boxes or due dates by hand: send the result and use what comes back.

## Check-ins

| Need | Call |
|---|---|
| Recent check-ins with tasks and quiz answers | `GET /api/v1/check-ins?from=YYYY-MM-DD` |
| One day's check-in (404 = not done) | `GET /api/v1/check-ins/<lesson date>` |
| Save the check-in (replaces it: send everything) | `PUT /api/v1/check-ins/<lesson date>` |

```json
{
  "energy": 4, "load": "about right",
  "confidenceDsa": 3, "confidenceSd1": 4, "confidenceSd2": null, "confidenceMain": 3, "confidenceLld": null,
  "confused": "…", "remembered": "…", "tomorrow": "…", "quizScore": "4/6",
  "tasks": [{ "task": "Re-solve LC 238", "status": "done" }, { "task": "SD 2", "status": "skipped" }],
  "answers": [{ "question": "Kadane: what do curr and best mean?", "grade": "correct", "cardCode": "Q2" }]
}
```

`load`: `too much` | `about right` | `too little`. Task `status`: `done` | `partly` | `skipped`.
Quiz `grade`: `correct` | `partial` | `missed`. A saved check-in shows as done in the dashboard's
lessons table; the lesson file itself is not edited any more.

## Documents (long text)

Lessons, stories, team meetings and the rest are still written as markdown files; `run.sh` and
`POST /api/v1/documents/sync` import them (one document per file, body stored in the
`Document.content` column of the hosted Postgres, metadata in columns: `Lesson`, `Story`, `TeamMeeting`).

| Need | Call |
|---|---|
| Lessons table: per lesson its problems and whether each was solved | `GET /api/v1/documents/lessons` |
| One lesson's markdown (lessons live only here; no `interviews/days/`) | `GET /api/v1/documents/lessons/<date>.md`, `…/latest.md` (newest), `…/export.md?last=7` (newest 7 in one file) |
| Save a lesson (replaces that date's lesson; its problems and columns come from the markdown) | `scripts/prep-api/lesson-save.sh <date> temp/lessons/<date>-lesson.md` (refuses < 4000 bytes or no "Check-in done"), i.e. `PUT /api/v1/documents/lessons/<date>` with `Content-Type: text/markdown` |
| Mark a lesson read / unread (dashboard button; `readAt` shows in the lessons table) | `POST /api/v1/documents/<id>/read` `{ "readAt": "YYYY-MM-DD" }` or `{ "readAt": null }` |
| Next day's problems (the Today page calls this by itself once every required problem of the current set is solved): adds up to 2 due re-solves + the Pending problems of the plan day holding the first Pending one, as a new set | `POST /api/v1/documents/<id>/next-problems` → the lesson row (409 while a problem of the current set is open). Each lesson problem has `batch` (1 = the lesson's own set, 2+ = pulled in); the gate counts every set, and re-saving the lesson replaces only set 1 |
| Documents of a kind (`lesson`, `story`, `team-meeting`, `plan`, …), stories by status | `GET /api/v1/documents?kind=story&status=skipped` |
| One document with its body | `GET /api/v1/documents/<id>` or `GET /api/v1/documents/by-source?path=interviews/…md` |
| Import new/changed markdown now | `POST /api/v1/documents/sync` |

## Team (`/api/v1/team`, the nightly team's records; was `interviews/team/`)

The student writes the inbox on the dashboard (More → Team: a message box and a Veto button per decision). The nightly team writes only through `scripts/prep-api/team-write.sh METHOD PATH FILE` (allow-list in its header; bodies in `temp/team/`, `.md` for notes, `.json` otherwise). `run.sh` alone writes the nightly diffs and the running flag. Read-only members get what they need from the team lead, in their prompt (`GET /team/export/team.md` is everything below in one file).

| Need | Call |
|---|---|
| Everything at once (inbox, memory, decisions + rejected, notes, needs-you, last meeting) | `GET /team/export/team.md` (or `decisions.md`, `inbox.md`, `needs.md`) |
| Inbox (each item: `id`, `date`, `text`, `handledAt`, `response`) | `GET /team/inbox`; the student: `POST /team/inbox` `{ "text" }` |
| Mark an inbox item handled (team) | `POST /team/inbox/<id>/handled` `{ "date", "response" }` |
| Decisions D<n> (cells in markdown; `state` = active / kept / reverted / vetoed / unclear, from `status`) | `GET /team/decisions`; `POST /team/decisions` `{ "date", "decision", "proposedBy", "evidence", "filesChanged", "signal", "checkBy", "status" }` (next D<n>); `PATCH /team/decisions/<n>` |
| Rejected proposals | `GET /team/rejected`; `POST /team/rejected` `{ "date", "proposal", "by", "whyNot" }` |
| Needs you | `GET /team/needs`; `POST /team/needs` `{ "date", "what", "why" }`; `PATCH /team/needs/<id>` `{ "status", "open" }` |
| Meeting notes | `GET /team/meetings` (list), `GET /team/meetings/<date>.md`; `PUT /team/meetings/<date>` (text/markdown, replaces); `POST /team/meetings/<date>/append` (run.sh guard notes) |
| Team memory, decision notes (verdict guides), README | `GET /team/docs/memory.md`, `notes.md`, `readme.md`; `PUT /team/docs/memory` or `/notes` (text/markdown, whole file) |
| Nightly program diffs (for reverts and vetoes) | `GET /team/changes`, `GET /team/changes/<date>.diff`; `PUT /team/changes/<date>` (run.sh) |
| Is the team running (`/day-review` waits) | `GET /team/status` → `{ "running", "since" }`; `PUT /team/status` `{ "running" }` (run.sh) |

## Program files (`/api/v1/program`, versioned; was `interviews/program/` and `interviews/plan/`)

A file is its path under the old `interviews/` folder: `program/daily-lesson.md`, `program/lesson-template.md`, `plan/learner-profile.md`, `plan/weeks/week-03.md`. Any `interviews/program/X` / `interviews/plan/X` in a rule means that file. Every write stores a version with its author, so `run.sh` can snapshot, cap (500 lines), diff and revert the team's changes, and `restore.sh <date>` can undo a night. There are no exported copies (the `interviews/` folder is gone): read-only members get excerpts from the team lead.

| Need | Call |
|---|---|
| List (path, title, version) / just the paths | `GET /program/files` / `GET /program/paths.txt` |
| Read one | `GET /program/files/<path>` (text/markdown), e.g. `get.sh /program/files/plan/learner-profile.md` |
| Exact-text edits (preferred: like an editor; each `old` must occur exactly once; all or nothing) | `PATCH /program/files/<path>?author=<who>` `{ "edits": [{ "old", "new" }], "append": "…", "note": "D<n>" }` |
| Replace a whole file | `PUT /program/files/<path>?author=<who>` (text/markdown) |
| History / one old version | `GET /program/versions/<path>` / `GET /program/versions/<path>?v=<n>` |
| Snapshot of all versions / put them back (run.sh, restore.sh) | `GET /program/snapshot.json` / `POST /program/restore` with that JSON |

**Job-search files** (`job-search/README.md`, `resume-checklist.md`, `referral-outreach.md`, `applications.md`, `behavioral-prep.md`; was the repo's `job-search/`) use the same calls but are the student's own: list them with `GET /program/paths.txt?roots=job-search` (the default lists only the team's zone, `program` + `plan` + `system-design`, which is all that run.sh snapshots, caps and reverts). The team and the lesson job can't write them.

**Areas (roots):** `program`, `plan`, `system-design` = the team's zone (snapshot, 500-line cap, revert; the default for lists) · `research` = the team's notes (`?roots=research`; recorded in the nightly diff, never capped or reverted) · `job-search` = the student's own (`?roots=job-search`; the team can't write it). Stories keep their old `interviews/system-design/stories/…` paths but are never program files: they're written only through `/stories`.

Who writes: the team (`scripts/prep-api/team-write.sh PATCH|PUT /program/files/…`, program/plan only, signed `team`), the lesson job (only `plan/learner-profile.md`, via `lesson-write.sh`, signed `lesson-job`), `/day-review` (the learner profile, `?author=day-review`), you or an interactive session (`?author=student` / `setup`).

## Concepts (`/api/v1/concepts`, chapters per track)

Dashboard: the **Concepts** tab of each track (`/dsa/concepts`, `/lld/concepts`, `/hld/concepts`, `/fsd/concepts`, `/python/concepts`, `/node/concepts`; Python and Node.js are their own sidebar entries), one page per chapter (`/lld/concepts/strategy`). **Databases** is one sidebar entry with five tabs, each its own track: `databases` (page `/databases/fundamentals`), `sql`, `postgresql`, `mongodb`, `redis` (pages `/databases/<track>`).

| Need | Call |
|---|---|
| List in reading order (no bodies) | `GET /concepts/<dsa\|lld\|hld\|fsd\|python\|node\|databases\|sql\|postgresql\|mongodb\|redis>` |
| One chapter with its questions, previous and next | `GET /concepts/<track>/<slug>` |
| Add or replace a chapter (replaces all its questions, so send every one) | `PUT /concepts/<track>/<slug>` `{ "position", "group", "title", "summary", "bodyMd", "questions": [{ "question", "answerMd" }] }` |

Link chapters as `/lld/concepts/<slug>`, or `/databases/<fundamentals|sql|postgresql|mongodb|redis>/<slug>` for databases. Code is Python in DSA and Python, and TypeScript elsewhere, diagrams are Mermaid, and `$` in text starts maths, so write ₹ or "dollars".

## Boards (`/api/v1/boards`, Excalidraw whiteboards)

Dashboard: **HLD → Boards** (`/hld/boards`) and **Frontend SD → Boards** (`/fsd/boards`). Every ```mermaid block the dashboard renders has **Edit on a board** (mode `copy`: the diagram converted to editable shapes, reference shown beside it) and **Draw from memory** (mode `recall`: blank board, the diagram hidden as the answer until "Show answer"). Boards save themselves while drawing. Write diagrams in stories, lessons and guides as Mermaid (see CLAUDE.md), never ASCII box art.

| Need | Call |
|---|---|
| List (no scenes), newest first | `GET /boards?track=hld\|fsd&sourceKey=<page path>` |
| One board with its scene | `GET /boards/<id>` |
| Make one | `POST /boards` `{ "title", "track": "hld"\|"fsd", "mode": "free"\|"copy"\|"recall", "sourceKey"?, "reference"? (Mermaid source), "scene"? }` |
| Rename / save the drawing | `PATCH /boards/<id>` `{ "title"?, "scene"? }` (scene = Excalidraw's `{ elements, appState, files }`, up to 10 MB) |
| Delete | `DELETE /boards/<id>` |

## AI chat (`/api/v1/chat`, the dashboard's "Ask Lara" panel)

The header's **Ask Lara** button opens a right-side panel that runs the Claude Code CLI in this project (`claude -p`, resumed per conversation, `--strict-mcp-config`), so it follows `CLAUDE.md` and the skills. It can **read** any file and the prep data (`scripts/prep-api/get.sh`) and **write prep data only** through `scripts/prep-api/chat-write.sh METHOD PATH 'JSON'` (POST/PATCH/PUT to the local API; program-file writes are signed `chat`). It can create and edit files **in `lld/` only**, when asked (`--permission-mode dontAsk` refuses everything else), and has no other shell commands. Conversations are stored in `ChatSession` / `ChatMessage`.

| Need | Call |
|---|---|
| Send a message (server-sent events: `session`, `text`, `tool`, `done` \| `error`) | `POST /chat/stream` `{ "message", "sessionId"?, "page"?, "voice"?, "cutOffAt"? }` (`voice: true` = the reply will be read aloud: short conversational turns, code and output in fenced blocks; `cutOffAt` = the sentence of the last reply at which the student interrupted) |
| Recent chats (`?page=/dsa/543` = started on that page; the call also deletes chats unused for 3 months or past a page's 10 newest) / one chat | `GET /chat/sessions` / `GET /chat/sessions/<id>` |

## Lara's link (`/api/v1/lara`, local only)

Lara, the voice assistant, is her own app in `lara/` (see its README). She talks to this one through these calls, and sends spoken questions to `/chat/stream` with `voice: true`.

| Need | Call |
|---|---|
| The page in the window in front (`null` = none open) | `GET /lara/page` |
| Open the page asked for in words; `{ say }` back, `null` = not such a request | `POST /lara/go` `{ "said": "navigate to LC 875" }` |
| Dashboard windows: stream of `go` / `refresh`, and the page each shows | `GET /lara/events?id=<id>`, `POST /lara/page` |
