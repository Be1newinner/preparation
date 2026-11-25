/**
 * One-time cut-over: the database becomes the owner of the daily system design stories.
 *
 *   1. Sync once more, so every story file and the log's status / shown counts are current.
 *   2. Import the backlog from interviews/system-design/daily-stories.md into StoryIdea.
 *   3. Mark the story documents as owned by the database (synced = false), so the files can be
 *      deleted without the sync dropping or overwriting them. Safe to re-run.
 *
 * After this, stories are written through /api/v1/stories only.
 *
 *   pnpm db:cutover-stories
 */
import "dotenv/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@server/lib/db";
import { syncFromRepo } from "@server/features/documents/documents.service";
import { hashOf } from "@server/features/documents/documents.store";

const LOG = path.resolve(process.cwd(), "../interviews/system-design/daily-stories.md");
if (!existsSync(LOG)) {
  console.error("daily-stories.md is gone: the cut-over already ran.");
  process.exit(1);
}

const synced = await syncFromRepo();
console.log(`Sync: ${synced.created} created, ${synced.updated} updated.`);

const md = readFileSync(LOG, "utf8");
const backlog = md
  .slice(md.indexOf("## Backlog"))
  .split("\n")
  .filter((l) => l.startsWith("- "))
  .map((l) => l.slice(2).trim());
if ((await prisma.storyIdea.count()) === 0) {
  await prisma.storyIdea.createMany({ data: backlog.map((topic) => ({ topic })) });
}

// The database owns the stories from now on (synced = false). Keep each one's old repo path,
// so lesson links to ../system-design/stories/<file>.md still open it; a document whose path
// was cleared by an earlier run is matched back to its file by content hash.
const dir = path.resolve(process.cwd(), "../interviews/system-design/stories");
const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
const byHash = new Map(files.map((f) => [hashOf(readFileSync(path.join(dir, f), "utf8")), f]));
let detached = 0;
for (const doc of await prisma.document.findMany({ where: { kind: "story" } })) {
  const file = doc.sourcePath ? path.basename(doc.sourcePath) : byHash.get(doc.contentHash);
  await prisma.document.update({
    where: { id: doc.id },
    data: { synced: false, sourcePath: file ? `interviews/system-design/stories/${file}` : doc.sourcePath },
  });
  detached++;
}

const stories = await prisma.story.count({ where: { number: { not: null } } });
const linked = await prisma.document.count({ where: { kind: "story", sourcePath: { not: null } } });
console.log(
  `Stories: ${stories} in the database, ${detached} owned by it (${linked} keep their old path); backlog: ${backlog.length} ideas.`
);
await prisma.$disconnect();
