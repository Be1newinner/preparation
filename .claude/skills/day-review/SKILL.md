---
name: day-review
description: Guided end-of-day check-in for the daily SDE-2 lesson (stored in the prep app). Quizzes me from memory on what today's lesson covered (one question at a time), grades each answer, re-explains what I missed in a different way, records how the day went, and updates the spaced-review queue and learner profile so tomorrow's lesson adapts. Use when I say "/day-review", "check-in", "review my day", "quiz me on today", "I'm done for today", or "how did today go".
---

# Day Review

Read and follow the program file **`program/day-review.md`** exactly: `curl -s http://127.0.0.1:9120/api/v1/program/files/program/day-review.md` (or `scripts/prep-api/get.sh /program/files/program/day-review.md`). The prep team improves that file over time; this skill only points to it.

**Program files live in the prep app** (versioned; there is no `interviews/program/` or `interviews/plan/`). Wherever it says `interviews/plan/X`, read `GET /api/v1/program/files/plan/X`. To update the learner profile, `PATCH /api/v1/program/files/plan/learner-profile.md?author=day-review` with `{ "edits": [{ "old": "<exact text, once>", "new": "…" }] }` and/or `{ "append": "…" }` (see `.claude/prep-api.md` → Program files).
