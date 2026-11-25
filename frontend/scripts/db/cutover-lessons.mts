/**
 * One-time cut-over: the database becomes the owner of the daily lessons.
 *
 *   1. Save every interviews/days/<date>-lesson.md through saveLesson, so each lesson's body,
 *      columns and problems match its file exactly (the API keeps readAt and check-ins).
 *   2. Mark every lesson document as owned by the database (synced = false), and check that
 *      each file's content is what the database now serves.
 *
 * After this, lessons are written through PUT /api/v1/documents/lessons/<date> only, and
 * interviews/days/ can be deleted. Safe to re-run while the folder still exists.
 *
 *   pnpm db:cutover-lessons
 */
import "dotenv/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@server/lib/db";
import { lessonMarkdown, saveLesson } from "@server/features/documents/documents.service";

const DIR = path.resolve(process.cwd(), "../interviews/days");
if (!existsSync(DIR)) {
  console.error("interviews/days is gone: the cut-over already ran.");
  process.exit(1);
}

const files = readdirSync(DIR).filter((f) => /^\d{4}-\d{2}-\d{2}-lesson\.md$/.test(f)).sort();
const mismatched: string[] = [];
for (const f of files) {
  const date = f.slice(0, 10);
  const body = readFileSync(path.join(DIR, f), "utf8");
  await saveLesson(date, body);
  if ((await lessonMarkdown(date)) !== body) mismatched.push(f);
}
const { count } = await prisma.document.updateMany({ where: { kind: "lesson" }, data: { synced: false } });

// today.md was a copy of the newest lesson; it must match what /lessons/latest.md serves now
const today = path.join(DIR, "today.md");
const todayOk = !existsSync(today) || readFileSync(today, "utf8") === (await lessonMarkdown("latest"));

console.log(`Lessons: ${files.length} files saved, ${count} lesson documents owned by the database.`);
console.log(mismatched.length ? `MISMATCH (do not delete the folder): ${mismatched.join(", ")}` : "Every file matches the database.");
console.log(todayOk ? "today.md matches /lessons/latest.md." : "today.md differs from /lessons/latest.md: check before deleting.");
await prisma.$disconnect();
process.exit(mismatched.length || !todayOk ? 1 : 0);
