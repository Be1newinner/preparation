import { prisma } from "@/lib/db.js";
import { AppError } from "@/middlewares/errorHandler.js";
import { createDocument, updateDocument } from "@/features/documents/documents.service.js";
import { deleteBody, hashOf, readBody } from "@/features/documents/documents.store.js";
import { summaryFrom, titleFrom, type Kind } from "@/features/documents/documents.kinds.js";

/**
 * The program files (was interviews/program/ and interviews/plan/): the rules the lesson,
 * the check-in and the team follow. A file is addressed by its path under interviews/
 * ("program/daily-lesson.md", "plan/weeks/week-03.md"); its Document keeps the old repo path.
 * Every write stores a DocumentVersion, so run.sh can snapshot, cap, revert and restore a
 * night's changes the way it did with files.
 */

const PATH = /^(program|plan|system-design|research|job-search|dsa)\/[A-Za-z0-9][A-Za-z0-9/_-]*\.md$/;

/**
 * Roots (all were folders: interviews/<root>/, and the repo's job-search/):
 * - program/, plan/, system-design/, dsa/: the team's zone. run.sh snapshots, caps and reverts
 *   exactly these, so they are the default everywhere. (dsa/ = the DSA README + week files that
 *   `pnpm db:import-dsa-plan` reads.)
 * - research/: the team's research notes. Recorded in the nightly diff, never capped or reverted.
 * - job-search/: the student's own. The team can't write it and a revert never touches it.
 */
export const TEAM_ROOTS = ["program", "plan", "system-design", "dsa"] as const;
export const ALL_ROOTS = [...TEAM_ROOTS, "research", "job-search"] as const;
/** Document kind of a new file in each root (dsa/ files were imported as "dsa-plan"). */
const KIND: Record<Root, Kind> = {
  program: "program",
  plan: "plan",
  "system-design": "system-design",
  dsa: "dsa-plan",
  research: "research",
  "job-search": "job-search",
};
export type Root = (typeof ALL_ROOTS)[number];

const sourceOf = (rel: string) => (rel.startsWith("job-search/") ? rel : `interviews/${rel}`);
const relOf = (sourcePath: string) => sourcePath.replace(/^interviews\//, "");
const prefixOf = (root: Root) => (root === "job-search" ? "job-search/" : `interviews/${root}/`);
// Stories kept their old paths (interviews/system-design/stories/…) but are written through
// /stories (write-ups, shown counts): they are never program files, so never snapshotted or reverted.
const STORIES = "interviews/system-design/stories/";
const whereRoots = (roots: readonly Root[]) => ({
  OR: roots.map((r) => ({ sourcePath: { startsWith: prefixOf(r) } })),
  NOT: { sourcePath: { startsWith: STORIES } },
});

export function checkPath(rel: string) {
  if (!PATH.test(rel) || rel.includes("..") || rel.startsWith("system-design/stories/")) {
    throw new AppError(`Not a program file: ${rel} (use <${ALL_ROOTS.join("|")}>/<name>.md)`, 400);
  }
  return rel;
}

export function parseRoots(value: unknown): readonly Root[] {
  if (value === undefined || value === "") return TEAM_ROOTS;
  const roots = String(value).split(",");
  if (!roots.every((r): r is Root => (ALL_ROOTS as readonly string[]).includes(r))) throw new AppError(`roots: use ${ALL_ROOTS.join(",")}`, 400);
  return roots as Root[];
}

async function findDoc(rel: string) {
  return prisma.document.findUnique({ where: { sourcePath: sourceOf(checkPath(rel)) } });
}

async function latestVersion(documentId: string) {
  return (await prisma.documentVersion.aggregate({ where: { documentId }, _max: { version: true } }))._max.version ?? 0;
}

/** Every file under the given roots (default: the team's zone) with its current version. */
export async function listFiles(roots: readonly Root[] = TEAM_ROOTS) {
  const docs = await prisma.document.findMany({ where: whereRoots(roots), orderBy: { sourcePath: "asc" }, select: { id: true, sourcePath: true, title: true, updatedAt: true } });
  return Promise.all(docs.map(async (d) => ({ path: relOf(d.sourcePath!), title: d.title, version: await latestVersion(d.id), updatedAt: d.updatedAt })));
}

export async function readFileText(rel: string) {
  const doc = await findDoc(rel);
  if (!doc) throw new AppError(`No program file ${rel}`, 404);
  return readBody(doc.contentPath);
}

/** Saves a whole file as a new version (no-op when unchanged). Creates the file if it's new. */
export async function writeFile(rel: string, content: string, author: string, note?: string) {
  const doc = await findDoc(rel);
  const fields = { title: titleFrom(content, rel), summary: summaryFrom(content) };
  if (doc && doc.contentHash === hashOf(content) && (await latestVersion(doc.id)) > 0) {
    return { path: rel, version: await latestVersion(doc.id), changed: false };
  }
  const saved = doc
    ? await updateDocument(doc.id, { ...fields, content })
    : await createDocument({ ...fields, kind: KIND[rel.split("/")[0] as Root], format: "md", content, sourcePath: sourceOf(rel) });
  await prisma.document.update({ where: { id: saved.id }, data: { synced: false } });
  const version = (await latestVersion(saved.id)) + 1;
  await prisma.documentVersion.create({ data: { documentId: saved.id, version, content, author, note } });
  return { path: rel, version, changed: true };
}

export type Edit = { old: string; new: string };

/**
 * Exact-text edits, like a code editor's replace: each `old` must occur exactly once in the
 * file as it is after the previous edits. All or nothing. `append` adds text at the end.
 */
export async function editFile(rel: string, edits: Edit[], append: string | undefined, author: string, note?: string) {
  let text = await readFileText(rel);
  edits.forEach((e, i) => {
    const count = text.split(e.old).length - 1;
    if (count !== 1) {
      throw new AppError(`Edit ${i + 1} not applied: its old text occurs ${count} times in ${rel} (it must occur exactly once). Nothing was changed.`, 409);
    }
    text = text.replace(e.old, () => e.new);
  });
  if (append) text = `${text.replace(/\n*$/, "\n")}${append.replace(/^\n*/, "")}`;
  return writeFile(rel, text, author, note);
}

export async function listVersions(rel: string) {
  const doc = await findDoc(rel);
  if (!doc) throw new AppError(`No program file ${rel}`, 404);
  return prisma.documentVersion.findMany({
    where: { documentId: doc.id },
    orderBy: { version: "desc" },
    select: { version: true, author: true, note: true, createdAt: true },
  });
}

export async function versionText(rel: string, version: number) {
  const doc = await findDoc(rel);
  const row = doc && (await prisma.documentVersion.findUnique({ where: { documentId_version: { documentId: doc.id, version } } }));
  if (!row) throw new AppError(`No version ${version} of ${rel}`, 404);
  return row.content;
}

/** The current version of every file in the team's zone: what run.sh saves before the team runs. */
export async function snapshot() {
  const files = await listFiles(TEAM_ROOTS);
  return { at: new Date().toISOString(), roots: [...TEAM_ROOTS], versions: Object.fromEntries(files.map((f) => [f.path, f.version])) };
}

/** Snapshots taken before 2026-10-29 had no `roots`: they covered program/ and plan/ only. */
const LEGACY_ROOTS: readonly Root[] = ["program", "plan"];

/**
 * Puts every file under the snapshot's roots back to its version (as a new version, so history is
 * kept). A file there that was created after the snapshot is removed: it didn't exist then (like
 * rsync --delete did). Files under other roots are never touched, so an older snapshot can't
 * delete files from an area it didn't cover.
 */
export async function restore(versions: Record<string, number>, author: string, note?: string, roots?: readonly Root[]) {
  const restored: string[] = [];
  const removed: string[] = [];
  const covered = (roots ?? LEGACY_ROOTS).filter((r) => (TEAM_ROOTS as readonly string[]).includes(r));
  for (const f of await listFiles(covered)) {
    const target = versions[f.path];
    if (target === undefined) {
      const doc = await findDoc(f.path);
      if (doc) {
        await prisma.document.delete({ where: { id: doc.id } });
        await deleteBody(doc.contentPath);
        removed.push(f.path);
      }
      continue;
    }
    if (target !== f.version) {
      const r = await writeFile(f.path, await versionText(f.path, target), author, note ?? `restored to v${target}`);
      if (r.changed) restored.push(f.path);
    }
  }
  return { restored, removed };
}
