/**
 * One-time import: interviews/plan/review-queue.md → ReviewCard rows + the
 * "Last processed check-in" marker.
 *
 *   pnpm db:import-review           # refuses if cards already exist
 *   pnpm db:import-review --force   # wipes cards (and their history) first
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@server/lib/db";

const QUEUE = path.resolve(process.cwd(), "../interviews/plan/review-queue.md");
const md = readFileSync(QUEUE, "utf8");
const force = process.argv.includes("--force");

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const RESULT: Record<string, string> = { "✅": "correct", "🟡": "partial", "❌": "missed" };

/** Splits a table row on "|" that isn't escaped or inside `code`. */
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
  return out.slice(1, -1); // drop the empty cells outside the outer pipes
}

const cards = md
  .split("\n")
  .filter((l) => /^\| Q\d+ \|/.test(l))
  .map((line) => {
    const c = cells(line);
    if (c.length !== 7) throw new Error(`Row has ${c.length} cells:\n${line}`);
    const [code, cue, type, sourceMd, box, due, last] = c;
    const retired = /retired/i.test(due) || /retired/i.test(box);
    return {
      code,
      cue,
      type,
      sourceMd,
      box: Number(box) || 5,
      nextDue: DATE.test(due) ? due : null,
      holdNote: !DATE.test(due) && !retired && due !== "—" ? due.replace(/^On hold\s*/i, "") : null,
      retired,
      lastResult: Object.entries(RESULT).find(([icon]) => last.includes(icon))?.[1] ?? null,
    };
  });

const marker = md.match(/^\*\*Last processed check-in:\*\*\s*(.+)$/m)?.[1].trim();

if ((await prisma.reviewCard.count()) && !force) {
  console.error("Review cards already exist: the database is the source of truth. Use --force to overwrite.");
  process.exit(1);
}

await prisma.$transaction([
  prisma.reviewCard.deleteMany(),
  prisma.reviewCard.createMany({ data: cards }),
  ...(marker
    ? [
        prisma.appState.upsert({
          where: { key: "review.last-processed-check-in" },
          create: { key: "review.last-processed-check-in", value: marker },
          update: { value: marker },
        }),
      ]
    : []),
]);

const held = cards.filter((c) => c.holdNote).length;
console.log(`Imported ${cards.length} review cards (${held} on hold, ${cards.filter((c) => c.retired).length} retired).`);
await prisma.$disconnect();
