/**
 * One-time import: interviews/dsa/progress-tracker.md + learnings.md → SQLite.
 *
 *   pnpm db:import-dsa            # refuses if the DSA tables already have rows
 *   pnpm db:import-dsa --force    # wipes the DSA tables and re-imports
 *
 * After the import the database is the source of truth; the markdown files
 * are only a fallback until they're deleted.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client.js";

const REPO_ROOT = path.resolve(process.cwd(), "..");
const TRACKER = path.join(REPO_ROOT, "interviews/dsa/progress-tracker.md");
const LEARNINGS = path.join(REPO_ROOT, "interviews/dsa/learnings.md");

const force = process.argv.includes("--force");
const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:../db/app.db" }),
});

const DATE = /\d{4}-\d{2}-\d{2}/;
const none = (s: string): string | null => {
  const t = s.trim();
  return t === "" || t === "—" || t === "-" ? null : t;
};

/** Splits a markdown table row into trimmed cells (no outer pipes). */
function cells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

// ─── Week tables ──────────────────────────────────────────────────────────────

type ProblemRow = {
  week: number;
  day: number;
  slot: string;
  lcNumber: number | null;
  title: string;
  url: string | null;
  level: string;
  pattern: string;
  status: string;
  dateSolved: string | null;
  gotItCold: boolean | null;
  gotItColdNote: string | null;
  resolveDue: string | null;
  keyTakeaway: string;
};

function parseWeeks(md: string): { weeks: { week: number; title: string }[]; rows: ProblemRow[] } {
  const weeks: { week: number; title: string }[] = [];
  const rows: ProblemRow[] = [];
  let week = 0;
  let day = 0;

  for (const line of md.split("\n")) {
    const w = line.match(/^## Week (\d+): (.+?)(?: \(\d+ Problems\))?\s*$/);
    if (w) {
      week = Number(w[1]);
      day = 0;
      weeks.push({ week, title: w[2] });
      continue;
    }
    if (line.startsWith("## ")) {
      week = 0; // left the week tables
      continue;
    }
    if (!week || !line.startsWith("|")) continue;

    const d = line.match(/^\|\s*\*\*Day (\d+)/);
    if (d) {
      day = Number(d[1]);
      continue;
    }
    const c = cells(line);
    if (c.length < 10 || c[0] === "#" || /^-+$/.test(c[0])) continue;
    if (c.length > 10) throw new Error(`Row has ${c.length} cells (a "|" inside a cell?):\n${line}`);

    const [slot, lc, name, level, pattern, status, dateSolved, cold, due, takeaway] = c;
    const link = name.match(/^\[(.+?)\]\((.+?)\)\s*(.*)$/);
    const coldText = none(cold);
    rows.push({
      week,
      day,
      slot,
      lcNumber: /^\d+$/.test(lc) ? Number(lc) : null,
      title: link ? `${link[1]}${link[3] ? ` ${link[3]}` : ""}` : name,
      url: link ? link[2] : null,
      level,
      pattern,
      status: status.replace(/\*/g, "").trim(),
      dateSolved: none(dateSolved),
      gotItCold: coldText ? coldText.startsWith("Y") : null,
      gotItColdNote: coldText?.match(/^[YN]\s*\((.+)\)$/)?.[1] ?? null,
      resolveDue: none(due),
      keyTakeaway: takeaway,
    });
  }
  return { weeks, rows };
}

// ─── Retrospectives ───────────────────────────────────────────────────────────

type Attempt = {
  n: number;
  name: string;
  verdict: string;
  note: string | null;
  session: string | null;
  date: string | null;
  bodyMd: string;
};

/**
 * Trials are kept as their original markdown (bodyMd), not split into
 * issue/why/fix: some bullets have nested sub-bullets, and splitting reorders them.
 */
function parseRetros(md: string): Map<number, { retroMd: string; attempts: Attempt[] }> {
  const out = new Map<number, { retroMd: string; attempts: Attempt[] }>();
  const start = md.indexOf("## Detailed Problem Retrospectives");
  const end = md.indexOf("## 7-Day Re-solve Retention Log");
  const section = md.slice(start, end);

  for (const block of section.split(/^### /m).slice(1)) {
    const lines = block.split("\n");
    const lc = Number(lines[0].match(/^LeetCode (\d+)/)?.[1]);
    if (!lc) throw new Error(`Unrecognised retro heading: ${lines[0]}`);

    const retro: string[] = [];
    const attempts: Attempt[] = [];
    let session: string | null = null;
    let current: Attempt | null = null;

    for (const line of lines.slice(1)) {
      if (/^---\s*$/.test(line)) continue;
      if (/^#### Trial Breakdown/.test(line)) {
        session = null;
        current = null;
        continue;
      }
      const s = line.match(/^#### (Re-solve .+)$/);
      if (s) {
        session = s[1];
        current = null;
        continue;
      }
      // "N. **Trial N — name [Verdict: …]** note", or an idea: "0. **Idea — name [Verdict: …]**"
      const t = line.match(/^(\d+)\. \*\*(?:Trial \d+ — )?(.+?)(?: \[Verdict: (.+?)\])?\*\*\s*(.*)$/);
      if (t) {
        current = {
          n: Number(t[1]),
          name: t[2],
          verdict: t[3] ?? "",
          note: t[4] || null,
          session,
          date: session?.match(DATE)?.[0] ?? null,
          bodyMd: "",
        };
        attempts.push(current);
        continue;
      }
      if (current) current.bodyMd += line.replace(/^ {3}/, "") + "\n";
      else retro.push(line);
    }
    for (const a of attempts) a.bodyMd = a.bodyMd.trim();
    out.set(lc, { retroMd: retro.join("\n").trim(), attempts });
  }
  return out;
}

// ─── Retention log ────────────────────────────────────────────────────────────

function parseRetention(md: string) {
  const out = new Map<
    number,
    { solvedCold: string | null; nextDue: string | null; recallCard: string | null; notes: string | null }
  >();
  const section = md.slice(md.indexOf("## 7-Day Re-solve Retention Log"));
  for (const line of section.split("\n")) {
    if (!line.startsWith("|")) continue;
    const c = cells(line);
    if (!/^\d+$/.test(c[0])) continue;
    const [lc, , , , solvedCold, nextDue, notes] = c;
    const card = nextDue.match(/Recall card \((Q\d+)\)/);
    out.set(Number(lc), {
      solvedCold: none(solvedCold),
      nextDue: card ? null : none(nextDue),
      recallCard: card ? card[1] : null,
      notes: none(notes ?? ""),
    });
  }
  return out;
}

// ─── Learnings ────────────────────────────────────────────────────────────────

function parseLearnings(md: string) {
  return md
    .split(/^## (?=\d+\. )/m)
    .slice(1)
    .map((block) => {
      const [heading, ...rest] = block.split("\n");
      const m = heading.match(/^(\d+)\. (.+)$/)!;
      const bodyMd = rest.join("\n").replace(/\n---\s*$/, "").trim();
      const refs = new Set([...block.matchAll(/LC (\d+)/g)].map((x) => x[1]));
      return {
        number: Number(m[1]),
        title: m[2].trim(),
        bodyMd,
        repeatCount: 1 + (bodyMd.match(/^### .*Pattern repeated/gim)?.length ?? 0),
        lcRefs: [...refs].join(","),
      };
    });
}

// ─── Main ─────────────────────────────────────────────────────────────────────

const trackerMd = readFileSync(TRACKER, "utf8");
const { weeks, rows } = parseWeeks(trackerMd);
const retros = parseRetros(trackerMd);
const retention = parseRetention(trackerMd);
const learnings = parseLearnings(readFileSync(LEARNINGS, "utf8"));

const existing = (await prisma.dsaProblem.count()) + (await prisma.dsaLearning.count());
if (existing && !force) {
  console.error(`DSA tables already have ${existing} rows. The database is the source of truth now.`);
  console.error("Re-run with --force only if you really want to overwrite it from the markdown.");
  process.exit(1);
}

// Got-It-Cold Easies that became recall cards in review-queue.md but never got a
// retention-log row (the team's "D2 gap" cards).
const MISSING_CARDS: Record<number, string> = { 1: "Q30", 383: "Q31" };
for (const [lc, card] of Object.entries(MISSING_CARDS)) {
  if (!retention.has(Number(lc))) {
    retention.set(Number(lc), { solvedCold: null, nextDue: null, recallCard: card, notes: null });
  }
}

const byLc = new Map(rows.filter((r) => r.lcNumber).map((r) => [r.lcNumber!, r]));
for (const lc of [...retros.keys(), ...retention.keys()]) {
  if (!byLc.has(lc)) throw new Error(`LC ${lc} has a retro or retention row but no week-table row`);
}

await prisma.$transaction(async (tx) => {
  await tx.dsaAttempt.deleteMany();
  await tx.dsaProblem.deleteMany();
  await tx.dsaWeek.deleteMany();
  await tx.dsaLearning.deleteMany();

  for (const w of weeks) await tx.dsaWeek.create({ data: w });
  for (const r of rows) {
    const retro = r.lcNumber ? retros.get(r.lcNumber) : undefined;
    const ret = r.lcNumber ? retention.get(r.lcNumber) : undefined;
    await tx.dsaProblem.create({
      data: {
        ...r,
        solvedCold: ret?.solvedCold ?? null,
        nextDue: ret?.nextDue ?? null,
        recallCard: ret?.recallCard ?? null,
        retentionNotes: ret?.notes ?? null,
        retroMd: retro?.retroMd || null,
        attempts: { create: retro?.attempts ?? [] },
      },
    });
  }
  for (const l of learnings) await tx.dsaLearning.create({ data: l });
});

const attempts = [...retros.values()].reduce((n, r) => n + r.attempts.length, 0);
console.log(
  `Imported ${weeks.length} weeks, ${rows.length} problems, ${attempts} attempts, ` +
    `${retention.size} retention rows, ${learnings.length} learnings.`
);
await prisma.$disconnect();
