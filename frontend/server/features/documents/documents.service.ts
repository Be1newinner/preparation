import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@server/lib/db";
import { env } from "@server/config/env";
import { AppError } from "@server/middlewares/errorHandler";
import type { Document } from "@server/generated/prisma/client";
import { classify, dateFromPath, KINDS, SOURCE_ROOTS, summaryFrom, titleFrom } from "./documents.kinds";
import { hashOf } from "./documents.store";
import { getDue, planOrder, todayIso } from "@server/features/dsa/dsa.service";
import type {
  CreateDocumentDto,
  LessonFields,
  ListDocumentsQuery,
  StoryFields,
  TeamMeetingFields,
  UpdateDocumentDto,
} from "./documents.schema";

const withDetails = { lesson: true, story: true, teamMeeting: true } as const;

/** API shape for lists and writes: the body and its hash stay out (get one document for its content). */
function present<T extends Partial<Document>>(doc: T) {
  const { content: _content, contentHash: _hash, ...rest } = doc;
  return rest;
}

async function findOrThrow(id: string) {
  const doc = await prisma.document.findUnique({ where: { id }, include: withDetails });
  if (!doc) throw new AppError(`Document "${id}" not found`, 404);
  return doc;
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function listKinds() {
  const counts = await prisma.document.groupBy({ by: ["kind"], _count: { _all: true } });
  return Object.entries(KINDS).map(([kind, label]) => ({
    kind,
    label,
    count: counts.find((c) => c.kind === kind)?._count._all ?? 0,
  }));
}

export async function listDocuments({ kind, q, status, track, limit }: ListDocumentsQuery) {
  const docs = await prisma.document.findMany({
    where: {
      kind,
      title: q ? { contains: q, mode: "insensitive" } : undefined, // SQLite matched case-insensitively; keep that
      // "open" = not learnt yet (skipped or written, HLD check not passed)
      story:
        status === "open"
          ? { status: { not: "passed" }, source: "daily", track }
          : status || track
            ? { status, track }
            : undefined,
    },
    include: withDetails,
    omit: { content: true },
    // Dated content newest first; undated alphabetically after it
    orderBy: [{ date: { sort: "desc", nulls: "last" } }, { title: "asc" }],
    take: limit,
  });
  return docs.map(present);
}

export async function getDocument(id: string) {
  const doc = await findOrThrow(id);
  return { ...present(doc), content: doc.content };
}

/** Looks a document up by the repo path it was imported from (for old relative links). */
export async function getBySource(sourcePath: string) {
  const doc = await prisma.document.findUnique({ where: { sourcePath }, include: withDetails });
  if (!doc) throw new AppError(`No document imported from "${sourcePath}"`, 404);
  return { ...present(doc), content: doc.content };
}

/**
 * The lessons table: one row per lesson with its DSA problems and whether each
 * was done. New problem: solved once DsaProblem.dateSolved is set. Re-solve: done
 * once a re-solve trial is logged on or after the lesson date.
 */
export async function listLessons() {
  const lessons = await prisma.lesson.findMany({
    include: {
      document: true,
      problems: { orderBy: { position: "asc" } },
      checkIn: { select: { energy: true, load: true, quizScore: true } },
    },
    orderBy: { number: "desc" },
  });
  const lcs = [...new Set(lessons.flatMap((l) => l.problems.map((p) => p.lcNumber)))];
  const dsa = await prisma.dsaProblem.findMany({
    where: { lcNumber: { in: lcs } },
    include: { attempts: { select: { date: true, session: true, createdAt: true } } },
  });
  const byLc = new Map(dsa.map((p) => [p.lcNumber, p]));

  return lessons.map(({ document, problems, checkIn, ...lesson }) => ({
    id: document.id,
    date: document.date,
    title: document.title,
    ...lesson,
    checkInDone: lesson.checkInDone || checkIn !== null, // ticked in the file, or recorded through the API
    checkIn,
    problems: problems.map((p) => {
      const d = byLc.get(p.lcNumber);
      const lessonDate = document.date ?? "";
      const done =
        p.role === "new"
          ? Boolean(d?.dateSolved)
          : Boolean(d?.attempts.some((a) => a.session !== null && a.date && a.date >= lessonDate));
      // The latest logged trial. The row's own updatedAt also moves on bulk edits (e.g. saving solutions),
      // so it's only the fallback for a problem marked solved without a trial.
      const lastTrial = d?.attempts.length ? new Date(Math.max(...d.attempts.map((a) => a.createdAt.getTime()))) : null;
      const lastUpdated = lastTrial ?? (done && d ? d.updatedAt : null);
      return { lcNumber: p.lcNumber, role: p.role, optional: p.optional, batch: p.batch, title: d?.title ?? null, done, lastUpdated };
    }),
  }));
}

/**
 * Called by the Today page by itself when a set is finished. Once every required problem of the lesson's
 * newest set is done, adds the next plan day's problems as a new set: up to 2 due re-solves first,
 * then the Pending problems of the plan day that holds the first Pending one (warm-ups optional).
 * Refused while a problem of the current set is open (one class at a time: nothing stacks).
 * The lesson gate counts the new set too, so tomorrow's lesson carries it if it isn't finished.
 */
export async function pullNextDayProblems(id: string) {
  const lesson = (await listLessons()).find((l) => l.id === id);
  if (!lesson) throw new AppError(`Document "${id}" is not a lesson`, 400);
  const batch = Math.max(1, ...lesson.problems.map((p) => p.batch));
  const current = lesson.problems.filter((p) => p.batch === batch && !p.optional);
  const open = current.filter((p) => !p.done);
  if (!current.length || open.length) {
    const left = open.map((p) => `LC ${p.lcNumber}`).join(", ");
    throw new AppError(left ? `Solve ${left} first` : "This lesson has no problems to finish first", 409);
  }

  const inLesson = new Set(lesson.problems.map((p) => p.lcNumber));
  const pending = (await prisma.dsaProblem.findMany({ where: { status: "Pending", dateSolved: null } }))
    .filter((p): p is typeof p & { lcNumber: number } => p.lcNumber !== null && !inLesson.has(p.lcNumber))
    .sort(planOrder);
  const first = pending.find((p) => p.slot !== "W") ?? pending[0];
  const fresh = first ? pending.filter((p) => p.week === first.week && p.day === first.day) : [];
  const resolves = (await getDue(lesson.date ?? todayIso()))
    .filter((p): p is typeof p & { lcNumber: number } => p.lcNumber !== null && !inLesson.has(p.lcNumber))
    .slice(0, 2);
  if (!fresh.length && !resolves.length) throw new AppError("Nothing left: no Pending problems and no re-solves due", 409);

  const start = Math.max(-1, ...(await prisma.lessonProblem.findMany({ where: { lessonId: id } })).map((p) => p.position)) + 1;
  const rows = [
    ...resolves.map((p) => ({ lcNumber: p.lcNumber, role: "resolve", optional: false })),
    ...fresh.map((p) => ({ lcNumber: p.lcNumber, role: "new", optional: p.slot === "W" })),
  ].map((p, i) => ({ ...p, lessonId: id, position: start + i, batch: batch + 1 }));
  await prisma.lessonProblem.createMany({ data: rows, skipDuplicates: true }); // two open tabs may both ask
  return (await listLessons()).find((l) => l.id === id)!;
}

/** A lesson's markdown by date, or the newest one ("latest": what today.md used to show). */
export async function lessonMarkdown(ref: string) {
  const doc = await prisma.document.findFirst({
    where: { kind: "lesson", ...(ref === "latest" ? {} : { date: ref }) },
    orderBy: { date: "desc" },
  });
  if (!doc) throw new AppError(ref === "latest" ? "No lessons yet" : `No lesson for ${ref}`, 404);
  return doc.content;
}

/** The newest `last` lessons, oldest first, as one markdown file (for agents without a shell). */
export async function lessonsExport(last: number) {
  const docs = await prisma.document.findMany({ where: { kind: "lesson" }, orderBy: { date: "desc" }, take: last });
  const bodies = docs.reverse().map((d) => d.content);
  return [`<!-- Generated from the prep app: the last ${docs.length} lessons, oldest first. Do not edit. -->`, ...bodies].join(
    "\n\n---\n\n"
  );
}

// ─── Write ────────────────────────────────────────────────────────────────────

/**
 * Saves the lesson for `date` from its markdown (the lesson job and /daily-lesson write through
 * this, not a file). Its columns and problems come from the markdown, as the old sync did; the
 * database owns it (synced = false). The old repo path is kept so relative links still resolve.
 */
export async function saveLesson(date: string, markdown: string) {
  const fields = { title: titleFrom(markdown, `${date}-lesson.md`), summary: summaryFrom(markdown), lesson: lessonFields(markdown) };
  const existing = await prisma.document.findFirst({ where: { kind: "lesson", date } });
  const id = existing
    ? (await updateDocument(existing.id, { ...fields, content: markdown })).id
    : (await createDocument({ ...fields, kind: "lesson", format: "md", date, content: markdown, sourcePath: `interviews/days/${date}-lesson.md` })).id;
  await prisma.document.update({ where: { id }, data: { synced: false } });
  return present(await findOrThrow(id));
}

/** Marks a lesson read on `date` (the dashboard's "Mark as read"), or unread with null. */
export async function setLessonRead(id: string, readAt: string | null) {
  const doc = await findOrThrow(id);
  if (!doc.lesson) throw new AppError(`Document "${id}" is not a lesson`, 400);
  return prisma.lesson.update({ where: { documentId: id }, data: { readAt } });
}

const emptyLesson = { weekday: "", week: null, day: null, topic: "" };

/** Lesson columns for Prisma: the problem list goes to LessonProblem rows. */
function lessonData(l: Partial<LessonFields>) {
  const { problems, ...columns } = l;
  return { columns, problems: problems?.map((p, position) => ({ ...p, position })) };
}

const bodyOf = (content: unknown) => (typeof content === "string" ? content : JSON.stringify(content, null, 2));

/** Lessons are numbered 1…n in date order; renumbered whenever one is added. */
async function renumberLessons() {
  const lessons = await prisma.lesson.findMany({ include: { document: { select: { date: true } } } });
  lessons.sort((a, b) => (a.document.date ?? "").localeCompare(b.document.date ?? ""));
  await prisma.$transaction([
    // Two passes so the unique index never sees a duplicate mid-update
    ...lessons.map((l, i) => prisma.lesson.update({ where: { documentId: l.documentId }, data: { number: -(i + 1) } })),
    ...lessons.map((l, i) => prisma.lesson.update({ where: { documentId: l.documentId }, data: { number: i + 1 } })),
  ]);
}

type Details = { lesson?: Partial<LessonFields>; story?: StoryFields; teamMeeting?: TeamMeetingFields };

/** Only the detail row that matches the document's kind is written. */
function detailWrites(kind: string, d: Details) {
  return {
    lesson: kind === "lesson" && d.lesson ? d.lesson : undefined,
    story: kind === "story" && d.story ? d.story : undefined,
    teamMeeting: kind === "team-meeting" && d.teamMeeting ? d.teamMeeting : undefined,
  };
}

export async function createDocument(dto: CreateDocumentDto) {
  const id = randomUUID();
  const body = bodyOf(dto.content);
  if (dto.kind === "lesson" && !dto.lesson) throw new AppError("A lesson needs its `lesson` fields", 400);
  const details = detailWrites(dto.kind, dto);
  const doc = await prisma.document.create({
    data: {
      id,
      kind: dto.kind,
      title: dto.title ?? (dto.format === "md" ? titleFrom(body, id) : id),
      summary: dto.summary !== undefined ? dto.summary : dto.format === "md" ? summaryFrom(body) : null,
      date: dto.date ?? null,
      format: dto.format,
      content: body,
      contentHash: hashOf(body),
      sourcePath: dto.sourcePath ?? null,
      synced: Boolean(dto.sourcePath), // created through the API = owned by the database
      lesson: details.lesson
        ? {
            create: {
              ...emptyLesson,
              ...lessonData(details.lesson).columns,
              number: -Date.now(),
              problems: { create: lessonData(details.lesson).problems ?? [] },
            },
          }
        : undefined,
      story: details.story ? { create: details.story } : undefined,
      teamMeeting: details.teamMeeting ? { create: details.teamMeeting } : undefined,
    },
  });
  if (details.lesson) await renumberLessons();
  return present(await findOrThrow(doc.id));
}

export async function updateDocument(id: string, dto: UpdateDocumentDto) {
  const doc = await findOrThrow(id);
  let content: string | undefined;
  let contentHash: string | undefined;
  if (dto.content !== undefined) {
    content = bodyOf(dto.content);
    contentHash = hashOf(content);
  }
  const details = detailWrites(doc.kind, dto);
  await prisma.document.update({
    where: { id },
    data: {
      title: dto.title,
      summary: dto.summary,
      date: dto.date,
      content,
      contentHash,
      lesson: details.lesson
        ? {
            upsert: {
              create: { ...emptyLesson, ...lessonData(details.lesson).columns, number: -Date.now() },
              update: lessonData(details.lesson).columns,
            },
          }
        : undefined,
      story: details.story ? { upsert: { create: details.story, update: details.story } } : undefined,
      teamMeeting: details.teamMeeting
        ? { upsert: { create: details.teamMeeting, update: details.teamMeeting } }
        : undefined,
    },
  });
  const problems = details.lesson && lessonData(details.lesson).problems;
  if (problems) {
    // Re-saving the lesson replaces its own set only; sets pulled in from the next day stay
    const pulled = await prisma.lessonProblem.findMany({ where: { lessonId: id, batch: { gt: 1 } } });
    const kept = new Set(pulled.map((p) => p.lcNumber));
    await prisma.$transaction([
      prisma.lessonProblem.deleteMany({ where: { lessonId: id, batch: 1 } }),
      prisma.lessonProblem.createMany({
        data: problems.filter((p) => !kept.has(p.lcNumber)).map((p) => ({ ...p, lessonId: id })),
      }),
    ]);
  }
  if (details.lesson && (!doc.lesson || dto.date)) await renumberLessons();
  return present(await findOrThrow(id));
}

// ─── Sync from the repo's markdown ────────────────────────────────────────────

const repoRoot = () => path.resolve(env.CONTENT_ROOT);

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(path.join(repoRoot(), dir), { withFileTypes: true }).catch(() => []);
  const nested = await Promise.all(
    entries
      .filter((e) => !e.name.startsWith(".") && !e.isSymbolicLink())
      .map((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : Promise.resolve([`${dir}/${e.name}`])))
  );
  return nested.flat();
}

/** Each story's row in the daily-stories.md log: # | Date | Topic | Takeaway | Status | Shown. */
async function storyLog(): Promise<Map<string, Omit<StoryFields, "category">>> {
  const log = await readFile(path.join(repoRoot(), "interviews/system-design/daily-stories.md"), "utf8").catch(() => "");
  const out = new Map<string, Omit<StoryFields, "category">>();
  for (const line of log.split("\n")) {
    const c = line.split("|").map((s) => s.trim());
    const link = c[3]?.match(/\]\((stories\/.+?\.md)\)/);
    if (!line.startsWith("|") || !link) continue;
    out.set(`interviews/system-design/${link[1]}`, {
      number: Number(c[1]) || null,
      takeaway: c[4] || null,
      status: c[5]?.includes("⏳") ? ("skipped" as const) : ("written" as const),
      shownCount: Number(c[6]) || 0,
    });
  }
  return out;
}

/** "# Wednesday 2026-10-28 · Week 3, Day 1: new week" → weekday, week, day, topic. */
export function lessonFields(markdown: string): LessonFields {
  const h1 = markdown.match(/^# (.+)$/m)?.[1] ?? "";
  const weekday = h1.match(/^(\w+day)\b/)?.[1] ?? "";
  const week = h1.match(/Week (\d+)/)?.[1];
  const day = h1.match(/Day (\d+)/)?.[1];
  const topic = h1.includes(":") ? h1.slice(h1.indexOf(":") + 1).trim() : h1;
  const boxes = markdown.match(/^\s*(?:- |#{1,6} )\[[ xX]\]/gm) ?? [];

  // New problems: "#### [ ] LC 205 — …"; re-solves: "- [ ] **LC 238 …" or "## 🧩 LC 189 … re-solve"
  const problems: LessonFields["problems"] = [];
  const add = (lcNumber: number, role: "new" | "resolve", optional: boolean) => {
    if (!problems.some((p) => p.lcNumber === lcNumber)) problems.push({ lcNumber, role, optional });
  };
  for (const line of markdown.split("\n")) {
    const optional = /optional/i.test(line);
    const fresh = line.match(/^#{2,4} \[[ xX]\] LC (\d+) —/);
    const resolve = line.match(/^\s*- \[[ xX]\] \*\*LC (\d+) /) ?? line.match(/^## .*LC (\d+) .*re-solve/i);
    if (fresh) add(Number(fresh[1]), "new", optional);
    else if (resolve) add(Number(resolve[1]), "resolve", optional);
  }

  return {
    weekday,
    week: week ? Number(week) : null,
    day: day ? Number(day) : null,
    topic,
    tasksTotal: boxes.length,
    tasksDone: boxes.filter((b) => /\[[xX]\]/.test(b)).length,
    checkInDone: /^\s*- \[[xX]\] \*\*Check-in done\*\*/m.test(markdown),
    problems,
  };
}

const storyCategory = (markdown: string) => markdown.match(/\*\*Category:\*\*\s*(.+)$/m)?.[1].trim() ?? null;
export const meetingPresent = (markdown: string) => markdown.match(/\*\*Present:\*\*\s*([^·\n]+)/)?.[1].trim() ?? "";

/**
 * Imports every markdown file under SOURCE_ROOTS (one document per file) and
 * updates documents whose source or log row changed. Deleting a markdown original
 * keeps its document; only files whose data moved into tables are dropped.
 */
export async function syncFromRepo() {
  const files = (await Promise.all(SOURCE_ROOTS.map(walk))).flat();
  const stories = await storyLog();
  const result = { created: 0, updated: 0, unchanged: 0, skipped: 0 };

  for (const sourcePath of files) {
    const kind = classify(sourcePath);
    if (!kind) {
      result.skipped++;
      continue;
    }
    const body = await readFile(path.join(repoRoot(), sourcePath), "utf8");
    const fields = {
      kind,
      title: titleFrom(body, sourcePath),
      summary: summaryFrom(body),
      date: dateFromPath(sourcePath),
      lesson: kind === "lesson" ? lessonFields(body) : undefined,
      story: kind === "story" ? { status: "skipped" as const, shownCount: 0, ...stories.get(sourcePath), category: storyCategory(body) } : undefined,
      teamMeeting: kind === "team-meeting" ? { present: meetingPresent(body) } : undefined,
    };
    const existing = await prisma.document.findUnique({ where: { sourcePath }, include: { story: true } });

    if (!existing) {
      await createDocument({ ...fields, format: "md", content: body, sourcePath });
      result.created++;
      continue;
    }
    if (!existing.synced) {
      result.skipped++; // the database owns it now; a leftover file must not overwrite it
      continue;
    }
    // A story's status/shown count changes in the log, not in its own file
    const s = existing.story;
    const storyChanged =
      fields.story && (!s || s.status !== fields.story.status || s.shownCount !== fields.story.shownCount || s.takeaway !== (fields.story.takeaway ?? null));
    const reclassified = existing.kind !== kind; // e.g. the LLD guides moved from system-design to lld
    const summaryMissing = existing.summary === null && fields.summary !== null; // some files have no plain paragraph
    if (existing.contentHash !== hashOf(body) || storyChanged || summaryMissing || reclassified) {
      if (reclassified) await prisma.document.update({ where: { id: existing.id }, data: { kind } });
      await updateDocument(existing.id, { ...fields, content: body });
      result.updated++;
    } else {
      result.unchanged++;
    }
  }

  // Files that stopped being documents because their data moved into tables
  // (e.g. the daily-stories log → Story columns): drop the copies, the files stay in the repo.
  const imported = await prisma.document.findMany({
    where: { sourcePath: { not: null }, synced: true },
    select: { id: true, sourcePath: true },
  });
  const retired = imported.filter((d) => classify(d.sourcePath!) === null);
  for (const d of retired) {
    await prisma.document.delete({ where: { id: d.id } });
  }
  return { ...result, removed: retired.length };
}
