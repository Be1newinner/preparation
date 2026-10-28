# LLD: one module a day

Machine coding / LLD is round 2 almost everywhere at the target companies, and the SDE-2 signal is **extensibility**: can you add a feature to an existing codebase without rewriting it? So every lesson day (Mon–Sat) has a **🧱 LLD module** block. You build **one module** into a project in this folder.

- Rules for picking and writing the day's module: [`interviews/program/daily-lesson.md`](../interviews/program/daily-lesson.md) (Step 2 "LLD module") and the template's section 🧱.
- What "good" looks like: [machine coding rules](../interviews/system-design/lld/README.md#machine-coding-rules). Build list and order: [backend](../interviews/system-design/lld/backend-builds.md) · [frontend](../interviews/system-design/lld/frontend-builds.md).

## Three kinds of day

| Mode | What happens | When |
|---|---|---|
| **Extend** | Add the next module to a project you already started (e.g. Parking Lot → add a pricing strategy). | Default while a project has open modules. This is the real interview: "now add X". |
| **New** | Start the next project from the build list. Module 1 = clarify requirements, entities, one working use case. | When the current project is done (3–5 modules). |
| **Base code** | The lesson writes a small, working starter project (entities, interfaces, one finished module, a demo). You read it for 5 min, then build the missing module into it without rewriting what's there. | About 1 in 3 projects, to practise reading someone else's code. |

## Folder layout

```
lld/
  README.md                 ← this file (rules)
  01-<project>/
    README.md               the full record of the project (template below)
    src/                    entities/ · services/ · repositories/ · strategies/ … (TS)
    demo.ts                 runs the use cases: node demo.ts
```

- TypeScript, run directly with Node 24 (`node demo.ts`, no build step). Node only strips types, so **no `enum`, no `namespace`, no constructor parameter properties**; use union types and plain fields. Imports use the `.ts` extension.
- One class per file, layered: entities → services → repositories/strategies. No `Manager` / `Helper` / `Data` names.
- **Your code is yours.** The lesson may add new files for a base-code day or a new module's stub, but never edits files you wrote. The nightly team can't write here at all.

## Reading rule (save tokens)

Read in this order and **stop as soon as you have the answer**:

1. The LLD tracker in the prep app (dashboard: LLD → Tracker / Learnings / Plan; API: `GET /api/v1/design/lld/stats`, `/sessions`, `/learnings`): status, verdicts, recurring mistakes, what's next.
2. The project's `README.md`: requirements, design, per-module record, file map.
3. Code: only (a) when reviewing a module that has no *Review* yet, (b) when the README can't answer the question, or (c) for files changed after the README's **Last reviewed** line (`ls -l --time-style=+%F lld/NN-<project>/src` shows dates). Read only those files, not the whole project.

**First time any AI reads a project's code** (or reads new code after *Last reviewed*): write what it learned into the project README right away (sections below) and update *Last reviewed*, so nobody has to read that code again.

## Project README template

Every `lld/NN-<project>/README.md` uses these sections. The lesson builder creates it with the first two filled; reviews fill the rest.

```markdown
# NN · <Project>
> Last reviewed: <YYYY-MM-DD> · files covered: <src/... list> · Status: in progress / done

## The question
<the prompt as an interviewer would say it, constraints, what's out of scope>

## Modules
| # | Date | Module | Mode | Verdict | Time |
|---|---|---|---|---|---|
| 1 | | | New / Extend / Base code | ⬜ | |

## Design (as built)
- Entities: <name → what it owns>
- Services / strategies / repositories: <name → responsibility>
- Seams for extension: <where a new X plugs in without editing existing code>
- Patterns used: <Strategy / Observer / State / Repository … and why>

## File map
| File | What's in it (1 line) |
|---|---|

## Module records
### Module N: <name> (<date>, <mode>, <verdict>)
- **What was asked:** <requirements + done-when checks>
- **What I did / how:** <approach, key classes added or changed, why>
- **Performance:** time taken vs 30 min, self-score, review score, hints used (0–2)
- **Issues & mistakes:** <bug or design smell + the concrete input / extension that exposes it>
- **Why I made it:** <the thinking behind it — the AI's inference, marked as such until I confirm>
- **How I fixed it / what to do next time:** <…>
- **Interviewer's next question:** <"now add X"> → <would the design survive it? yes / needs change in …>

## Open issues / next modules
- <…>
```
