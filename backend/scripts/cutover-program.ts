/**
 * One-time cut-over: the database becomes the owner of the program files
 * (was interviews/program/ and interviews/plan/), with a version history.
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
import { prisma } from "@/lib/db.js";
import { listFiles, readFileText, writeFile } from "@/features/program/program.service.js";

const ROOT = path.resolve(process.cwd(), "../interviews");
const roots = ["program", "plan"].filter((r) => existsSync(path.join(ROOT, r)));
if (roots.length === 0) {
  console.error("interviews/program and interviews/plan are gone: the cut-over already ran.");
  process.exit(1);
}

function walk(rel: string): string[] {
  return readdirSync(path.join(ROOT, rel)).flatMap((name) => {
    const child = `${rel}/${name}`;
    if (name.startsWith(".")) return [];
    return statSync(path.join(ROOT, child)).isDirectory() ? walk(child) : name.endsWith(".md") ? [child] : [];
  });
}

const files = roots.flatMap(walk).sort();
const mismatch: string[] = [];
for (const rel of files) {
  const body = readFileSync(path.join(ROOT, rel), "utf8");
  await writeFile(rel, body, "cutover", "imported from the repo file");
  if ((await readFileText(rel)) !== body) mismatch.push(rel);
}

const saved = await listFiles();
const missing = files.filter((f) => !saved.some((s) => s.path === f));
console.log(`Program files: ${files.length} saved (${saved.length} in the database, each with a version history).`);
console.log(mismatch.length || missing.length ? `MISMATCH (do not delete the folders): ${[...mismatch, ...missing].join(", ")}` : "Every file matches the database.");
await prisma.$disconnect();
process.exit(mismatch.length || missing.length ? 1 : 0);
