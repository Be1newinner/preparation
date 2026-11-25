/**
 * One-time cut-over: the database becomes the owner of the program files
 * (was interviews/program/ and interviews/plan/) and the student's job-search files
 * (was job-search/), with a version history. Only the folders still present are imported.
 *
 * Each file is saved through the program service (version 1, author "cutover", or a new version
 * if it was already imported and changed), then read back and compared byte for byte.
 * Safe to re-run while the folders exist.
 *
 *   pnpm db:cutover-program
 */
import "dotenv/config";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { prisma } from "@server/lib/db";
import { listFiles, readFileText, writeFile, type Root } from "@server/features/program/program.service";

// Each root and the repo folder it came from (2026-10-29: program + plan; then job-search)
const REPO = path.resolve(process.cwd(), "..");
const SOURCES: { root: Root; dir: string }[] = [
  { root: "program", dir: "interviews/program" },
  { root: "plan", dir: "interviews/plan" },
  { root: "job-search", dir: "job-search" },
  { root: "system-design", dir: "interviews/system-design" },
  { root: "research", dir: "interviews/research" },
  { root: "dsa", dir: "interviews/dsa" },
];
const present = SOURCES.filter((s) => existsSync(path.join(REPO, s.dir)));
if (present.length === 0) {
  console.error("interviews/program, interviews/plan and job-search are gone: the cut-over already ran.");
  process.exit(1);
}

/** Markdown files under a source folder, as <root>/<path inside>. */
function walk(src: { root: Root; dir: string }, sub = ""): { rel: string; file: string }[] {
  return readdirSync(path.join(REPO, src.dir, sub)).flatMap((name) => {
    const inside = sub ? `${sub}/${name}` : name;
    const file = path.join(REPO, src.dir, inside);
    if (name.startsWith(".")) return [];
    if (statSync(file).isDirectory()) return walk(src, inside);
    return name.endsWith(".md") ? [{ rel: `${src.root}/${inside}`, file }] : [];
  });
}

const files = present.flatMap((s) => walk(s)).sort((a, b) => a.rel.localeCompare(b.rel));
const mismatch: string[] = [];
for (const { rel, file } of files) {
  const body = readFileSync(file, "utf8");
  await writeFile(rel, body, "cutover", "imported from the repo file");
  if ((await readFileText(rel)) !== body) mismatch.push(rel);
}

const saved = await listFiles(present.map((s) => s.root));
const missing = files.filter((f) => !saved.some((s) => s.path === f.rel)).map((f) => f.rel);
console.log(`Files from ${present.map((s) => s.dir).join(", ")}: ${files.length} saved (${saved.length} in the database, each with a version history).`);
console.log(mismatch.length || missing.length ? `MISMATCH (do not delete the folders): ${[...mismatch, ...missing].join(", ")}` : "Every file matches the database.");
await prisma.$disconnect();
process.exit(mismatch.length || missing.length ? 1 : 0);
