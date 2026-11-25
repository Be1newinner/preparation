---
name: hld-check
description: Oral HLD check for a system design story. Claude asks questions one at a time, the student answers from memory, Claude grades each answer at the SDE-2 bar and re-explains what was missed. The story counts as learnt (completed) only when Claude is satisfied with every answer, which unlocks the next HLD class. Use when I say "/hld-check", "/hld-check 3", "quiz me on HLD", "test me on story N", "check my system design", or after I type a story write-up.
---

# HLD Check

> **The student does this in the dashboard** (HLD → HLD check, `http://localhost:9121/hld/check/<n>` for a backend story; System design → SD check, `http://localhost:9121/fsd/check/<n>` for a frontend one; the backend runs the same rules through `backend/src/features/stories/hld-check.service.ts`). Point them there. Use this skill only if they explicitly ask for it here or the app is down.

**Two rounds (2026-11-01):** every story has a `track`. `hld` = backend high-level design: grade on requirements with numbers, APIs, data model, components, the bottleneck, failure, trade-offs. `fsd` = frontend system design: grade on RADIO (what the user does and the constraint that breaks the naive UI, component tree and where state lives, client-server API and transport, optimizations with a number, a11y, offline, races), **not** on backend scale. Use the matching gate track (`HLD` or `SD`) below.

**Student rule (2026-10-28):** an HLD story is completed only after the student has answered Claude's questions and **Claude is satisfied**. A write-up alone isn't enough. This skill is the only way a story gets that status. The nightly team cannot edit it (it lives in `.claude/`).

The app enforces the bar: `POST /stories/<n>/pass` is refused unless the story has a write-up and, in that day's check, at least **3 questions** were asked and each question's **latest** answer is graded `correct`. Never work around a refusal. It means the check isn't done.

API: `http://127.0.0.1:9121/api/v1` (see `.claude/prep-api.md`; if `/api/health` fails, start it with `pnpm dev` at the repo root in the background). For long text, write the JSON to a scratchpad file and send it with `-d @file.json`.

## 1. Pick the story

- An argument (`/hld-check 3`) → that story.
- Otherwise, the class the next lesson waits for: `GET /scheduler/gate?date=<tomorrow>`, the `HLD` track's `open` stories (or `SD` if they asked for frontend), oldest number first. If none are open: `GET /stories/next-repeat?track=hld` (or `fsd`).
- Already `passed` → say so and offer the next open one.
- Read the story (`GET /stories/<n>`): its situation, fix, trade-offs, follow-up questions and answers, recall card. Also check `GET /stories/<n>/checks` for earlier sessions: re-ask what was weak, don't repeat what was solid.

Tell the student in one line: which story, how it works ("I'll ask 3–5 questions one at a time; it counts as learnt when every answer is solid"), and that the story is closed book.

## 2. Write-up first (if there isn't one)

If `writtenAt` is empty: ask them to explain the story in their own words, closed book: what breaks and why (with a number), the fix, one trade-off. Save it **verbatim** with 2–3 lines of feedback: `POST /stories/<n>/write-up` `{ "date", "text", "feedback" }`. The write-up isn't graded, but use its gaps to choose the questions.

## 3. Ask, one question at a time

Ask **3–5 questions**, one per message, and wait for the answer. Never put the answer in the question, and never offer choices to pick from. Make them produce the answer ("Why does fan-out on write break for celebrities?", not "Is it write amplification?").

Cover these, in this order, adapting to the story:
1. **The mechanism:** what breaks and why, with the number that makes it break.
2. **The fix and why it works:** the key idea, said as an invariant or a flow.
3. **A trade-off:** what the fix costs and when you'd choose differently.
4. **An interviewer follow-up:** from the story's follow-ups, or a "now the load is 10×" / "this component dies" variation (frontend: "10,000 items on a slow phone" / "the network drops mid-action" / "a screen-reader user").
5. (If 1–4 were shaky) **say it like in the interview:** a 2–3 sentence answer to the opening prompt.

## 4. Grade every answer, then record it

Grade at the SDE-2 bar (what an interviewer would accept out loud):
- **correct**: the right mechanism, in their own words, with the reason. A small imprecision that doesn't change the design is fine.
- **partial**: the right direction but a missing piece the interviewer would probe (no number, no reason, a missing failure case).
- **missed**: wrong, a guess, or "I don't know".

Reply with the grade first, then 1–3 lines: ✅ what was right, 🟡 what was missing. For partial or missed, **re-explain it in a different way** from the story (a new analogy or a tiny worked example, ≤ 6 lines), then move on.

Record each answer straight away, before the next question:
`POST /stories/<n>/checks` `{ "date": "<today>", "question": "<exact text>", "answer": "<their words, verbatim>", "grade": "correct|partial|missed", "feedback": "<your 1–3 lines>" }`

**Re-ask** every partial or missed question later in the same session, after at least one other question, with the **exact same question text**, so the app sees its latest grade. If it's still not correct after the second re-ask, stop pushing: the check stays open for another day.

## 5. Decide

- `GET /stories/<n>/checks/summary?date=<today>`: if `canPass` is true and you are genuinely satisfied (you'd accept these answers in a real interview), pass it: `POST /stories/<n>/pass` `{ "date", "note": "<1–2 lines: why it's solid>" }`. Tell the student it's learnt, and say whether that unlocks the next HLD class (`GET /scheduler/gate?date=<tomorrow>`).
- **Not satisfied, even if `canPass` is true** (e.g. the answers were right but memorised words with no reasoning): don't pass. Ask one more probing question and record it.
- Not passed by the end: say plainly what's still open (the `blockers`), and that the story comes back in the next lessons until it passes. No guilt wording.

## Rules

- Closed book: if they paste text from the story, grade it as missed and ask for their own words.
- JS/TS framing for any code-ish answer; SDE-2 scope (the system design README's "Skip entirely": `scripts/prep-api/get.sh /program/files/system-design/README.md`).
- Be honest about certainty: where the story's "real solution" is an industry approach or an inference, don't mark an equally valid alternative design as wrong.
- Short messages. One question per message.
