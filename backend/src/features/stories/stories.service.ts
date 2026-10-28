import { prisma } from "@/lib/db.js";
import { AppError } from "@/middlewares/errorHandler.js";
import { createDocument, getDocument, updateDocument } from "@/features/documents/documents.service.js";
import type { CreateStoryDto, UpdateStoryDto, WriteUpDto } from "./stories.schema.js";

/**
 * Daily system design stories. Each story is a Document (kind "story", body in db/jsons)
 * with a Story row: number, category, takeaway, status, shown count. The rules from
 * CLAUDE.md live here: numbering, +1 shown on a repeat, "learnt only when written".
 */

async function findStory(number: number) {
  const story = await prisma.story.findUnique({ where: { number }, include: { document: true } });
  if (!story) throw new AppError(`Story #${number} not found`, 404);
  return story;
}

const flat = ({ document, ...story }: Awaited<ReturnType<typeof findStory>>) => ({
  id: document.id,
  title: document.title,
  date: document.date,
  summary: document.summary,
  ...story,
});

export async function listStories(status?: "skipped" | "written") {
  const stories = await prisma.story.findMany({
    where: { status, number: { not: null } },
    include: { document: true },
    orderBy: { number: "asc" },
  });
  return stories.map(flat);
}

export async function getStory(number: number) {
  const story = await findStory(number);
  return { ...flat(story), content: (await getDocument(story.documentId)).content };
}

/** The story to repeat: the oldest ⏳ skipped one not already in today's lesson; null = pick a new topic. */
export async function nextRepeat(exclude: number[] = []) {
  const story = await prisma.story.findFirst({
    where: { status: "skipped", number: { notIn: exclude, not: null } },
    include: { document: true },
    orderBy: { number: "asc" },
  });
  return story ? flat(story) : null;
}

/** A new story: next number, shown once, ⏳ skipped until the student writes it up. */
export async function createStory(dto: CreateStoryDto) {
  const last = await prisma.story.findFirst({ where: { number: { not: null } }, orderBy: { number: "desc" } });
  const doc = await createDocument({
    kind: "story",
    format: "md",
    title: dto.title,
    date: dto.date,
    content: dto.content,
    story: {
      number: (last?.number ?? 0) + 1,
      category: dto.category ?? null,
      takeaway: dto.takeaway,
      status: "skipped",
      shownCount: 1,
    },
  });
  await prisma.story.update({ where: { documentId: doc.id }, data: { lastShown: dto.date } });
  if (dto.ideaId) {
    await prisma.storyIdea.update({ where: { id: dto.ideaId }, data: { usedOn: dto.date, storyId: doc.id } });
  }
  return getStory((last?.number ?? 0) + 1);
}

/** Presented again (repeat of a skipped story): +1 shown. */
export async function markShown(number: number, date: string) {
  const story = await findStory(number);
  return prisma.story.update({
    where: { documentId: story.documentId },
    data: { shownCount: story.shownCount + 1, lastShown: date },
  });
}

/** The student's own words, pasted verbatim under "## ✍️ My write-up": the story counts as learnt. */
export async function addWriteUp(number: number, dto: WriteUpDto) {
  const story = await findStory(number);
  const { content } = await getDocument(story.documentId);
  const section = [`## ✍️ My write-up (${dto.date})`, "", dto.text, ...(dto.feedback ? ["", `**Feedback:** ${dto.feedback}`] : [])];
  await updateDocument(story.documentId, { content: `${content.trimEnd()}\n\n${section.join("\n")}\n` });
  await prisma.story.update({ where: { documentId: story.documentId }, data: { status: "written", writtenAt: dto.date } });
  return getStory(number);
}

/** Adds a section at the end, e.g. follow-up answers asked for later. */
export async function appendToStory(number: number, markdown: string) {
  const story = await findStory(number);
  const { content } = await getDocument(story.documentId);
  await updateDocument(story.documentId, { content: `${content.trimEnd()}\n\n${markdown.trim()}\n` });
  return getStory(number);
}

export async function updateStory(number: number, dto: UpdateStoryDto) {
  const story = await findStory(number);
  const { category, takeaway, ...doc } = dto;
  if (doc.title || doc.content) await updateDocument(story.documentId, doc);
  if (category !== undefined || takeaway !== undefined) {
    await prisma.story.update({ where: { documentId: story.documentId }, data: { category, takeaway } });
  }
  return getStory(number);
}

// ─── Backlog ──────────────────────────────────────────────────────────────────

export const listIdeas = () => prisma.storyIdea.findMany({ where: { usedOn: null }, orderBy: { id: "asc" } });

export const createIdea = (topic: string) => prisma.storyIdea.create({ data: { topic } });

export async function deleteIdea(id: number) {
  const idea = await prisma.storyIdea.findUnique({ where: { id } });
  if (!idea) throw new AppError(`Backlog idea ${id} not found`, 404);
  await prisma.storyIdea.delete({ where: { id } });
}

// ─── Markdown view (old daily-stories.md shape), for read-only agents ─────────

export async function logMarkdown(): Promise<string> {
  const [stories, ideas] = await Promise.all([listStories(), listIdeas()]);
  const cell = (s: string | null | undefined) => (s ?? "—").replace(/\|/g, "\\|");
  return [
    "# Daily System Design Stories",
    "",
    "> Generated from the prep app's database (GET /api/v1/stories/export.md). Do not edit: write through the API.",
    "",
    "| # | Date | Topic | One-line takeaway | Status | Shown |",
    "|---|---|---|---|---|---|",
    ...stories.map(
      (s) =>
        `| ${s.number} | ${s.date ?? "—"} | ${cell(s.title)} | ${cell(s.takeaway)} | ${s.status === "written" ? "✅ written" : "⏳ skipped"} | ${s.shownCount} |`
    ),
    "",
    "## Backlog",
    "",
    ...ideas.map((i) => `- (${i.id}) ${i.topic}`),
    "",
  ].join("\n");
}
