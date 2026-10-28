---
name: daily-lesson
description: Plans and writes one day's SDE-2 study lesson and saves it into the prep app (scripts/prep-api/lesson-save.sh; shown on the dashboard's Today page). Covers the day's DSA problems and due re-solves, two system design studies in simple language with something you can see live, the day's JS/React/TS/career block from the 12-week plan, and a spaced-recall warm-up. Before writing, it reads progress, mistakes and last days' check-ins and adapts the day. Runs nightly from the scheduler (scripts/daily-lesson/run.sh). Also use it when I ask to "make/regenerate today's lesson", "plan tomorrow", or "/daily-lesson [date]".
---

# Daily Lesson

Read and follow the program file **`program/daily-lesson.md`** exactly: `scripts/prep-api/get.sh /program/files/program/daily-lesson.md` (it links the lesson template and teaching method next to it: `get.sh /program/files/program/lesson-template.md`, `…/learning-method.md`). The prep team improves those files over time; this skill only points to them.

**Program files live in the prep app** (moved 2026-10-29, versioned; there is no `interviews/program/` or `interviews/plan/`). Wherever a rule says `interviews/program/X` or `interviews/plan/X`, read it with `get.sh /program/files/program/X` or `get.sh /program/files/plan/X` (e.g. `plan/learner-profile.md`, `plan/weeks/week-03.md`). The lesson job may change only the learner profile, through `scripts/prep-api/lesson-write.sh PATCH /program/files/plan/learner-profile.md <file>.json` with `{ "append": "…" }` or `{ "edits": [{ "old", "new" }] }`.
