# Interview Preparation — Claude Rules

## Who I am / what we're preparing for

- **Target role:** SDE-2 **Full Stack Developer**.
- **Experience:** **3.5 YOE now (Oct 2026)**. Preparing for interviews **~6 months out (around Apr 2027)**, when I'll have **4 YOE**. Prepare me for the 4-YOE SDE-2 bar; resume/plan files saying 3.5 YOE are accurate for today.
- **Interview language:** JavaScript / TypeScript (never switch to Python).
- **Plan:** 12-week plan in the prep app's program files (`plan/README.md`, `plan/weeks/week-NN.md`; read with `scripts/prep-api/get.sh /program/files/plan/…`); DSA rules in `dsa/README.md` (program files: `get.sh /program/files/dsa/README.md`).
- Judge every answer at the **SDE-2 bar**: optimal complexity for the constraints, a clean loop invariant, clear naming, and an explanation I can say out loud. "Accepted on LeetCode" is not the bar.

## Prep app: data lives in the database

The structured prep data is in the prep app (`frontend/`: the Next.js dashboard and its API in `frontend/server/`, served from `pages/api`; `pnpm dev` at the repo root, http://localhost:9121; can also be deployed to Vercel): the **DSA, LLD, HLD (backend) and frontend system design trackers / learnings / plans, the review queue and check-ins**. HLD and frontend system design are **separate rounds and separate tracks** (design kind `hld` vs `fsd`; story `track: hld` vs `fsd`; dashboard: **HLD** vs **System design**). Read and write them through its API as described in **`.claude/prep-api.md`**, never through markdown: the old tracker files (`interviews/dsa/progress-tracker.md`, `learnings.md`, `interviews/plan/review-queue.md`, `lld/progress-tracker.md`, the LLD/HLD build and system lists and `schedule.md`) were removed on 2026-10-28. Don't recreate them; they're in git history if ever needed. Long text (lessons, stories, meetings) is still written as markdown and synced in. When more features move into the app, `.claude/prep-api.md` lists them.

## Skills
- **`/dsa-teacher`**: teaching DSA patterns, hints, and reviewing LeetCode solutions.
- **HLD check** lives in the dashboard (HLD → HLD check for backend stories, System design → SD check for frontend ones), not the terminal. The `/hld-check` skill is only a fallback when the app is down.
- **`/interview-coach`**: every other round (JS/React internals, machine coding, system design, behavioral), mock interviews with scorecards.

## DSA help: review → log → learn (every time)

Applies whenever I ask for help on a DSA / LeetCode problem and you see **anything wrong**: wrong answer, TLE, infinite loop, wrong complexity claim, made-up starting value (sentinel), off-by-one, edge-case patching, misleading names, or a weak interview explanation.

### 1. Explain the issue
- Name the bug and show a **concrete failing input** with a short dry run (a table works well).
- Explain *why* it fails in terms of the invariant (Initialization / Maintenance / Termination) or the complexity math.
- Give hints first. If you include a full solution, mark it as a spoiler so I can try it myself first.
- **Approved solutions come from the app, never freshly generated.** Every DSA problem has one stored SDE-2 solution (`GET /api/v1/dsa/problems/<lc>/solution`; dashboard: the problem page's *Approved solution* spoiler). Whenever you show a full solution or I ask for one, show that stored text as it is (code and all), and record it with `POST …/solution/shown` (the problem page shows the solution only once the problem is Cleared or I've asked for it). If it returns 404, write one at the SDE-2 bar in the standard format (Approach → Invariant → TS code → Complexity → Edge cases → Say it out loud) and save it with `PUT …/solution` first, then show it. Only replace a stored one when it's wrong or below the bar, and tell me what changed.
- Point out interview polish separately from correctness bugs, so I know which ones would actually cost me.

### 2. Log it in the DSA tracker (prep app API, see `.claude/prep-api.md`)
For each problem, log one trial per attempt (`POST /api/v1/dsa/problems/<lc>/attempts`):
- **Trial N — short name [Verdict: Wrong Answer / TLE / Accepted, but … / Accepted, Interview-Ready]**
- *Issue/Failure Mode:* what broke, with the failing input.
- *Why I made it:* the thinking that led to the bug (not just the symptom).
- *How I overcame it:* the question or insight that fixed it.

Also keep these up to date (`PATCH /api/v1/dsa/problems/<lc>`): the problem's row (Status, Date Solved, Got-It-Cold, Re-solve Due = solved + 7 days, Key Takeaway) and its retention fields (Solved Cold?, Next due, notes). The Overall Summary and Up Next are computed by the app.
- **Got-It-Cold = N** if I needed a hint, saw a solution, or took more than one trial.
- Once my code is correct and clean, mark it **Cleared** without asking.

### 3. Capture the lesson in the DSA learnings (prep app API)
- **New kind of mistake** → add a numbered section (`POST /api/v1/dsa/learnings`): *The Mistake → Why It Happened → The Rule → How I Overcame It*, plus a short pre-coding checklist if it fits.
- **Repeat of an existing lesson** → don't duplicate it (`PATCH /api/v1/dsa/learnings/<n>` with `repeated: true`). Add the new problem as another example under the existing section and say clearly that **the pattern repeated** (e.g. "2nd time: LC 11, LC 121"). Also point this out to me in the reply.
- Link related problems coming up in the plan that have the same trap.

### 4. Be honest about the "why"
The *Why I made it* part is your inference. Say so in the reply and ask me to correct it if it's wrong.

### 5. Check for a misread (DSA, LLD and HLD)
Many wrong answers come from **misreading the question**, not from a bad algorithm (e.g. LC 560: I took "subarray" to mean any items; it means contiguous). Whenever something is wrong, ask first: *did I solve the problem that was asked?* Look for an undefined or half-known term (subarray vs subsequence vs subset, distinct vs unique, in-place, stable), an unchecked constraint (negatives, duplicates, sorted, empty, size), or a wrong return type.
- If it was a misread, say so plainly in *Why I made it* (the trial's `why`: mark it **misread**) and tell me which term or constraint I got wrong.
- Track it: **DSA learning §18** (`PATCH /api/v1/dsa/learnings/18` with `repeated: true`, add the problem to `lcRefs`, say the pattern repeated); LLD, HLD and frontend SD have their own "misread the prompt" learning rows (`PATCH …/lld/learnings/4`, `…/hld/learnings/1`, `…/fsd/learnings/1` with `repeated: true` and `appendSeenIn`).
- When teaching or hinting, start with the 60-second restate: define each noun, write one tiny example, list constraints and return type, say it back. Make me do this before coding.

### 6. Reminder stack (learnings come back on every page)
The dashboard shows a draggable stack of 3 learning cards at random times (DSA, LLD, HLD learnings and notes). The stack is **pinned**: the same 3 cards come back in every popup until each one gets **OK**. **OK** = read: it won't return until every item has been read, and a new card takes its slot next popup. **Skip** = hidden for this popup only, back with the others next time (skips never pile up). So recording only helps if the entry is written to be re-read in 20 seconds: short, with the rule first.
- Any **new term or fact I learn** (e.g. "subarray = contiguous") goes in as a note: `POST /api/v1/reminders/notes` `{ "title": "Term: subarray", "bodyMd": "…" }`. Do this when I say I learnt something new, or when a correction teaches me a term.
- Learnings (§, LLD, HLD rows) join the stack automatically. Progress: `GET /api/v1/reminders/all`.
- **Cards are a quick read:** the card shows the title and one line (max ~140 chars, plain text, rule first, no tables or code); the full text is behind "More". Whenever you add a learning or note, also write its one-liner: `PUT /api/v1/reminders/quick` `{ "key": "dsa:19", "text": "…" }` (keys: `dsa:<n>`, `lld:<n>`, `hld:<n>`, `fsd:<n>`, `note:<id>`). Without it the card falls back to an auto-cut of "The Rule", which can read badly.

## LLD help: README first, code only if needed (every time)

Applies whenever I ask about or share an LLD / machine coding module in `lld/`.
- **Read in order, stop when answered:** the LLD tracker in the prep app (`GET /api/v1/design/lld/stats`, `/sessions`, `/learnings`; see `.claude/prep-api.md`) → the project's `README.md` → only the code files changed after the README's *Last reviewed* date. Never re-read a whole project to answer something the README already records.
- **After reading code for the first time** (or new code): fill the project README right away from the template in `lld/README.md`: the question, design as built, file map, and a module record (what I did, how, performance, issues with a concrete failing input or extension, *why I made it* marked as your inference, fix, the interviewer's next "now add X"). Update *Last reviewed*.
- **Then log** through the API: that module's session (`PATCH /api/v1/design/lld/sessions/<n>`: verdict, time, scores, main issue, learning §; or `POST …/sessions` if it has no row), the build's status (`PATCH …/problems/<n>`), and the recurring LLD mistakes (`POST …/learnings` for a new kind; `PATCH …/learnings/<n>` with `repeated: true` and `appendSeenIn` for a repeat, and tell me the pattern repeated). The Summary counts are computed. Same honesty and spoiler rules as DSA.

## Daily system design story (every day, every session)

Each day I work with you on **interview prep**, share **at least one real-world system design problem** with a proper explanation. Do this once per day, at the end of the reply, even on a DSA-only day.

- **Not when I'm changing the prep software.** If the request is a code or config change to the prep app or its tooling (backend, frontend, scripts, skills, CLAUDE.md), give no story and make no story API calls (`next-repeat`, `shown`). Stories are only for study sessions.

- **Format:** *Situation* (what breaks and why, with numbers) → *Naive approach and why it fails* → *Real solution* (how the company handles it) → *Trade-offs* → *How to say it in an interview* (2–3 sentences) → *Follow-up questions* an interviewer would ask.
- **Diagrams are Mermaid, never ASCII box art** (stories, lessons, guides, chat): a ```mermaid block, `flowchart LR`/`TB` for architecture and `sequenceDiagram` for a request flow. Quote every label (`A["Message Svc<br/>stateless"]`, `-->|"label"|`) and leave `;` and `#` out of text. The dashboard draws them and lets me open each one on an Excalidraw board (HLD/System design → Boards: *Edit on a board*, or *Draw from memory* with the diagram hidden as the answer).
- **Topics:** real company problems, e.g. Twitter feed fan-out on write vs read, YouTube video delivery (CDN, adaptive bitrate), Uber/Ola fake driver supply suppression to trigger surge pricing. Mix backend HLD, frontend system design, and tricky edge problems (abuse, fraud, hot keys, thundering herd).
- **Stories live in the prep app** (`/api/v1/stories`, see `.claude/prep-api.md`; dashboard: HLD → All stories for backend, System design → All stories for frontend). Every story has a `track` (`hld` backend / `fsd` frontend); pass it on `POST /api/v1/stories`. There is no stories log or story file any more: never write `daily-stories.md` or `interviews/system-design/stories/`.
- **Learnt only when I pass its HLD check.** First I write what I understood, in my own words (I can type it to you): save it verbatim with 2–3 lines of feedback through `POST /api/v1/stories/<n>/write-up` (status → ✍️ written). Then the **HLD check on the dashboard** (HLD → HLD check, `/hld/check/<n>`; I don't work through terminal commands for this): Claude asks me questions one at a time, grades each answer and records it. Only when you're satisfied with every answer is the story **passed** (learnt, `POST /api/v1/stories/<n>/pass`; the app refuses it otherwise). Until then it's not learnt (⏳ skipped or ✍️ written). After a write-up, point me to `http://localhost:9121/hld/check/<n>` (backend story) or `http://localhost:9121/fsd/check/<n>` (frontend story). **The daily story repeats the oldest story not passed yet** not used in today's lesson (`GET /api/v1/stories/next-repeat?exclude=<today's story numbers>`) instead of a new topic, every time, until it's passed: `POST /api/v1/stories/<n>/shown`, then end with the ✍️ write-it prompt. New topics only when `next-repeat` returns null.
- **A new story** (only then): pick from the backlog (`GET /api/v1/stories/ideas`) or a fresh topic that isn't in the log (`GET /api/v1/stories`), then `POST /api/v1/stories` with the date, title, category, one-line takeaway and the full write-up as `content` (story, follow-up questions and their answers, recall card); pass `ideaId` when it comes from the backlog. When I ask for follow-up answers later, add them with `POST /api/v1/stories/<n>/append`.
- **Be honest about certainty:** where a company's exact internals are public (engineering blogs, papers), say so; where it's a common industry approach or my inference, say that instead of presenting it as the company's confirmed design.
- Keep it SDE-2 scoped (see the system design README's "Skip entirely": `GET /api/v1/program/files/system-design/README.md`). Don't skip the story because the session was short.

## Daily lessons (in the prep app)

- A systemd user timer runs `scripts/daily-lesson/run.sh` at 23:00 and builds the **next day's** lesson with the `/daily-lesson` skill. Lessons live **only in the prep app** (moved 2026-10-28; `interviews/days/` is gone, don't recreate it): the skill drafts in `temp/lessons/` and saves with `scripts/prep-api/lesson-save.sh <date> <draft>`; read one with `GET /api/v1/documents/lessons/<date>.md` (`latest.md` = newest). The dashboard's Today page shows it. If the machine was off at 23:00, it builds **today's** lesson on boot/resume. Missed past days are never backfilled. **One class at a time:** DSA, LLD and HLD each get a new class only when the previous one is over. While every track is still open, no new lesson is built (`GET /api/v1/scheduler/gate`; the dashboard's Scheduler page shows what it's waiting for).
- **Program files are in the prep app** (moved 2026-10-29, versioned): the lesson / check-in rules (`program/*`), the plan + learner profile (`plan/*`), system design study material (`system-design/*`), the DSA README + week files (`dsa/*`), the team's research notes (`research/*`) and my job-search files (`job-search/*`). Any `interviews/<area>/X` for those areas (or `job-search/X`) means `GET /api/v1/program/files/<area>/X`. Any `interviews/program/X` or `interviews/plan/X` in a rule means `GET /api/v1/program/files/program/X` or `…/plan/X`; there are no such folders any more, don't recreate them. There are no exported copies: the team's read-only members get the data from the team lead, in their prompt.
- Lesson state: the learner profile (`plan/learner-profile.md`; my preferences override defaults), the review queue and check-ins (spaced recall, in the prep app). The nightly script starts the app's API if needed. All data lives in the hosted Prisma Postgres (`DATABASE_URL` in `backend/.env`, moved 2026-11-24): nothing is stored on this machine; don't add a local database, `db/` folder or local dumps. One exception (2026-12-22, my request): the desktop app keeps a read cache of API responses in the OS app-data folder (`~/.config/Preparation/cache/server-cache.json` on Linux; `frontend/server/lib/disk-cache.ts`, set by `electron/main.cjs`). It is only a cache, never the source of truth: keep it. The `interviews/` folder is gone (2026-10-29): everything that lived there is in the app; don't recreate it.
- `/day-review` = guided end-of-day check-in. It quizzes me and records results for tomorrow.
- **The team (records in the prep app; dashboard → More → Team):** after the lesson, the nightly run uses the `team-lead` skill. The leader convenes read-only expert members (`.claude/agents/`: learning-scientist, researcher, psychologist, teacher, interviewer), checks verdicts on past changes, then **decides and implements** up to 2 changes to the program files (`program/*` and `plan/*` in the app: the lesson and check-in rules the skills follow; every change is versioned) within `.claude/skills/team-lead/guardrails.md`. Writes to protected files are blocked by the script. I can veto with the Veto button next to a decision (or write `VETO D<n>`) on the Team page (`/team`), and my word overrides the team. Its meetings, decisions, memory, inbox and needs-you live in the app (`/api/v1/team`, moved 2026-10-28: there is no `interviews/team/`, don't recreate it); it writes them only through `scripts/prep-api/team-write.sh`. Research notes go to `research/*` in the app (was `interviews/research/`).
- The 2 SD studies in a lesson count as that day's system design story (they're recorded in the app's stories). In a session, still give a story at the end, but pick one not used today.

## General
- Read the DSA learnings (`GET /api/v1/dsa/learnings`) before reviewing, so feedback uses my own terms and catches repeat mistakes.
- Keep replies short and concrete. Use tables for dry runs and comparisons.
- Next problem: follow the day-by-day order in the DSA week files (`GET /api/v1/dsa/plan`, or the program files `dsa/week-*.md`) and "Up Next" from `GET /api/v1/dsa/stats`.
