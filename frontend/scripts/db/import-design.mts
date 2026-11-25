/**
 * One-time import of the LLD / HLD markdown into the design tables:
 *   interviews/system-design/lld/{backend,frontend}-builds.md  → DesignProblem (kind lld)
 *   interviews/system-design/hld/{backend-systems,frontend-system-design}.md → DesignProblem (kind hld)
 *   interviews/system-design/schedule.md                       → plannedWeek (mapped below)
 *   lld/progress-tracker.md: Module log                         → DesignSession (kind lld)
 *   lld/progress-tracker.md: Recurring LLD mistakes             → DesignLearning (kind lld)
 *
 *   pnpm db:import-design           # refuses if design rows exist
 *   pnpm db:import-design --force   # wipes the design tables first
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@server/lib/db";

const ROOT = path.resolve(process.cwd(), "..");
const read = (p: string) => readFileSync(path.join(ROOT, p), "utf8");
const force = process.argv.includes("--force");

/** Splits a table row on "|" outside `code` and not escaped. */
function cells(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inCode = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "`") inCode = !inCode;
    if (ch === "|" && !inCode && line[i - 1] !== "\\") {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out.slice(1, -1);
}

/** Data rows (first cell is a number) of every table in a markdown file, with the "## " section they're under. */
function rows(md: string): { section: string; c: string[] }[] {
  let section = "";
  const out: { section: string; c: string[] }[] = [];
  for (const line of md.split("\n")) {
    if (line.startsWith("## ")) section = line.slice(3).trim();
    if (!line.startsWith("|")) continue;
    const c = cells(line);
    if (/^\d+$/.test(c[0] ?? "")) out.push({ section, c });
  }
  return out;
}

/** "**Rate Limiter** (token bucket …)" → name "Rate Limiter", scope "token bucket …" */
function splitName(cell: string) {
  const m = cell.match(/^\*\*(.+?)\*\*\s*(?:\((.+)\))?\s*$/);
  return m ? { name: m[1], scope: m[2] ?? null } : { name: cell.replace(/\*\*/g, ""), scope: null };
}

// Planned weeks from schedule.md, by plan number (the schedule names builds loosely,
// e.g. "Cart", "Autocomplete-component", so the mapping is written out here).
const LLD_WEEK: Record<number, number> = {
  21: 3, 22: 3, 8: 3, // Todo, Stopwatch, Cart
  5: 4, 6: 4, 13: 4, 17: 4, // Parking Lot, Splitwise, Autocomplete, Nested comments
  3: 5, 1: 5, 14: 5, 11: 5, // Notification, Rate Limiter, Data Table, Elevator
  4: 6, 9: 6, 15: 6, 18: 6, 19: 6, // Pub-Sub, Task Scheduler, Infinite Scroll, Multi-step Form, File Explorer
  10: 7, 16: 7, 2: 7, 12: 7, // Food Delivery, Kanban, LRU+TTL, Library
};
const HLD_WEEK: Record<number, number> = {
  1: 7, 2: 7, // URL Shortener, Rate Limiter
  3: 8, 4: 8, // Notification, Chat
  5: 9, 11: 9, 12: 9, // News Feed, Autocomplete (FE), Feed (FE)
  13: 10, 14: 10, 15: 10, // Dashboard, Chat (FE), Video Player
};

// ─── Plan: builds and systems ─────────────────────────────────────────────────

const lldProblems = [
  ...rows(read("interviews/system-design/lld/backend-builds.md")).map((r) => ({ ...r, track: "backend" })),
  ...rows(read("interviews/system-design/lld/frontend-builds.md")).map((r) => ({ ...r, track: "frontend" })),
].map(({ c: [num, build, testing, askedAt], track }) => {
  const { name, scope } = splitName(build);
  const number = Number(num);
  return {
    kind: "lld",
    number,
    name,
    track,
    tier: /warm-up/i.test(askedAt) ? "warm-up" : null,
    testing,
    askedAt,
    plannedWeek: LLD_WEEK[number] ?? null,
    notes: scope ? `Scope: ${scope}` : null,
  };
});

const hldProblems = [
  ...rows(read("interviews/system-design/hld/backend-systems.md")).map((r) => ({ ...r, track: "backend" })),
  ...rows(read("interviews/system-design/hld/frontend-system-design.md")).map((r) => ({ ...r, track: "frontend" })),
].map(({ c: [num, system, testing], section, track }) => {
  const { name, scope } = splitName(system);
  const number = Number(num);
  return {
    kind: "hld",
    number,
    name,
    track,
    tier: track === "frontend" ? null : /^core/i.test(section) ? "core" : "extend", // "## Core five…" vs "## Extend into…"
    testing,
    askedAt: null,
    plannedWeek: HLD_WEEK[number] ?? null,
    notes: scope ? `Scope: ${scope}` : null,
  };
});

// ─── Tracker: LLD module log ──────────────────────────────────────────────────

const tracker = read("lld/progress-tracker.md");
const section = (title: string) => {
  const start = tracker.indexOf(`## ${title}`);
  const end = tracker.indexOf("\n## ", start + 1);
  return tracker.slice(start, end === -1 ? undefined : end);
};

const VERDICT: [RegExp, string][] = [
  [/✅/, "interview-ready"],
  [/🟡/, "works-but"],
  [/❌/, "wrong"],
  [/⬜\s*(pending|assigned)/i, "pending"],
  [/⬜/, "skipped"],
];

const none = (s: string | undefined) => (!s || s === "—" ? null : s);

const sessions = rows(section("Module log")).map(({ c }) => {
  const [num, date, project, task, mode, time, verdict, scores, mainIssue, learningRef] = c;
  const link = project.match(/\[(.+?)\]\((.+?)\/README\.md\)/);
  const [self, review] = (scores ?? "").split("/").map((s) => Number(s.trim()) || null);
  return {
    kind: "lld",
    number: Number(num),
    date: date.match(/\d{4}-\d{2}-\d{2}/)![0],
    dateNote: date.match(/\((.+)\)/)?.[1] ?? null,
    project: link?.[1] ?? project,
    projectPath: link ? `lld/${link[2]}` : null,
    task,
    mode: none(mode),
    timeSpent: none(time),
    verdict: VERDICT.find(([re]) => re.test(verdict))?.[1] ?? "pending",
    verdictNote: verdict.replace(/^[✅🟡❌⬜]\s*/u, "").trim() || null,
    selfScore: self ?? null,
    reviewScore: review ?? null,
    mainIssue: none(mainIssue),
    learningRef: none(learningRef),
  };
});

// ─── Learnings: recurring LLD mistakes ────────────────────────────────────────

const learnings = rows(section("Recurring LLD mistakes")).map(({ c: [num, mistake, seenIn, rule] }) => ({
  kind: "lld",
  number: Number(num),
  mistake,
  seenIn,
  rule,
  repeatCount: 1 + (seenIn.match(/pattern repeated|\bagain\b/gi)?.length ?? 0),
}));

// ─── Write ────────────────────────────────────────────────────────────────────

const existing = (await prisma.designProblem.count()) + (await prisma.designSession.count());
if (existing && !force) {
  console.error("Design tables already have rows: the database is the source of truth. Use --force to overwrite.");
  process.exit(1);
}

await prisma.$transaction(async (tx) => {
  await tx.designSession.deleteMany();
  await tx.designLearning.deleteMany();
  await tx.designProblem.deleteMany();
  await tx.designProblem.createMany({ data: [...lldProblems, ...hldProblems] });

  // Link sessions to the build they practise ("01 · Rate Limiter" → LLD #1 Rate Limiter)
  const lld = await tx.designProblem.findMany({ where: { kind: "lld" } });
  for (const s of sessions) {
    const problem = lld.find((p) => s.project.toLowerCase().includes(p.name.toLowerCase()));
    await tx.designSession.create({ data: { ...s, problemId: problem?.id ?? null } });
  }
  const started = new Set(
    (await tx.designSession.findMany({ where: { problemId: { not: null } } })).map((s) => s.problemId!)
  );
  await tx.designProblem.updateMany({ where: { id: { in: [...started] } }, data: { status: "in-progress" } });

  await tx.designLearning.createMany({ data: learnings });
});

console.log(
  `Imported ${lldProblems.length} LLD builds, ${hldProblems.length} HLD systems, ${sessions.length} LLD sessions, ${learnings.length} LLD learnings.`
);
await prisma.$disconnect();
