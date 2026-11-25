import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";
import { createDocument, getDocument, updateDocument } from "@server/features/documents/documents.service";
import { trackOf, type CheckAnswerDto, type CreateStoryDto, type PassDto, type StorySource, type StoryStatus, type StoryTrack, type UpdateStoryDto, type WriteUpDto } from "./stories.schema";

/**
 * Daily system design stories. Each story is a Document (kind "story", body in Document.content)
 * with a Story row: number, category, takeaway, status, shown count. The rules from
 * CLAUDE.md live here: numbering, +1 shown on a repeat, and "learnt only when the HLD check is
 * passed": the write-up alone moves it to "written"; it's learnt ("passed") only after Claude has
 * graded every question of an /hld-check as correct (enforced in passCheck).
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

export async function listStories(status?: StoryStatus, source: StorySource = "daily", track?: StoryTrack) {
  const stories = await prisma.story.findMany({
    where: { status, source, track, number: { not: null } },
    include: { document: true },
    orderBy: { number: "asc" },
  });
  return stories.map(flat);
}

export async function getStory(number: number) {
  const story = await findStory(number);
  return { ...flat(story), content: (await getDocument(story.documentId)).content };
}

/** The story to repeat: the oldest one not passed yet, not already in today's lesson; null = pick a new topic. */
export async function nextRepeat(exclude: number[] = [], track?: StoryTrack) {
  const story = await prisma.story.findFirst({
    where: { status: { not: "passed" }, source: "daily", track, number: { notIn: exclude, not: null } },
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
      track: dto.track ?? trackOf(dto.category),
    },
  });
  await prisma.story.update({ where: { documentId: doc.id }, data: { lastShown: dto.date } });
  if (dto.ideaId) {
    await prisma.storyIdea.update({ where: { id: dto.ideaId }, data: { usedOn: dto.date, storyId: doc.id } });
  }
  return getStory((last?.number ?? 0) + 1);
}

/**
 * An HLD the student practised elsewhere: stored as a story (own source) that is already "written"
 * (the HLD is the write-up). Never repeated by the lessons; it counts for the HLD class only when its check passes.
 */
export async function createOwnStory(dto: { date: string; title: string; takeaway: string; category: string; content: string; track: StoryTrack }) {
  const last = await prisma.story.findFirst({ where: { number: { not: null } }, orderBy: { number: "desc" } });
  const number = (last?.number ?? 0) + 1;
  const doc = await createDocument({
    kind: "story",
    format: "md",
    title: dto.title,
    date: dto.date,
    content: dto.content,
    story: { number, category: dto.category, takeaway: dto.takeaway, status: "written", shownCount: 0, track: dto.track },
  });
  await prisma.story.update({ where: { documentId: doc.id }, data: { source: "own", writtenAt: dto.date } });
  return number;
}

/** Presented again (repeat of a skipped story): +1 shown. */
export async function markShown(number: number, date: string) {
  const story = await findStory(number);
  return prisma.story.update({
    where: { documentId: story.documentId },
    data: { shownCount: story.shownCount + 1, lastShown: date },
  });
}

/** The student's own words, pasted verbatim under "## ✍️ My write-up". Not learnt yet: that needs the HLD check. */
export async function addWriteUp(number: number, dto: WriteUpDto) {
  const story = await findStory(number);
  const { content } = await getDocument(story.documentId);
  const section = [`## ✍️ My write-up (${dto.date})`, "", dto.text, ...(dto.feedback ? ["", `**Feedback:** ${dto.feedback}`] : [])];
  await updateDocument(story.documentId, { content: `${content.trimEnd()}\n\n${section.join("\n")}\n` });
  await prisma.story.update({
    where: { documentId: story.documentId },
    data: { status: story.status === "passed" ? "passed" : "written", writtenAt: dto.date },
  });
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
  const { category, takeaway, track, ...doc } = dto;
  if (doc.title || doc.content) await updateDocument(story.documentId, doc);
  if (category !== undefined || takeaway !== undefined || track !== undefined) {
    await prisma.story.update({ where: { documentId: story.documentId }, data: { category, takeaway, track } });
  }
  return getStory(number);
}

// ─── HLD check: Claude asks, the student answers, Claude grades ───────────────

export const MIN_CHECK_QUESTIONS = 3;

export async function listChecks(number: number) {
  const story = await findStory(number);
  return prisma.storyCheck.findMany({ where: { storyId: story.documentId }, orderBy: { id: "asc" } });
}

/** One graded answer. Asking the same question again later (after a re-explain) is a new row. */
export async function addCheckAnswer(number: number, dto: CheckAnswerDto) {
  const story = await findStory(number);
  if (story.status === "passed") throw new AppError(`Story #${number} is already passed`, 409);
  return prisma.storyCheck.create({ data: { storyId: story.documentId, ...dto } });
}

/** Where a check session stands: each question's latest grade, and what still blocks a pass. */
export async function checkSummary(number: number, date: string) {
  const story = await findStory(number);
  // "pending" = the question the dashboard is waiting on; not answered yet, so it doesn't count
  const rows = await prisma.storyCheck.findMany({ where: { storyId: story.documentId, date, grade: { not: "pending" } }, orderBy: { id: "asc" } });
  const latest = new Map<string, (typeof rows)[number]>();
  for (const r of rows) latest.set(r.question.trim(), r);
  const questions = [...latest.values()].map((r) => ({ question: r.question, grade: r.grade, tries: rows.filter((x) => x.question.trim() === r.question.trim()).length }));
  const blockers = [
    ...(story.writtenAt ? [] : ["No write-up saved yet (POST /stories/<n>/write-up)"]),
    ...(questions.length < MIN_CHECK_QUESTIONS ? [`Only ${questions.length} of ${MIN_CHECK_QUESTIONS} questions asked`] : []),
    ...questions.filter((q) => q.grade !== "correct").map((q) => `Not correct yet (${q.grade}): ${q.question}`),
  ];
  return { number, date, status: story.status, questions, canPass: blockers.length === 0, blockers };
}

/**
 * Claude is satisfied: the story is learnt. Refused unless a write-up exists and, in that day's
 * check, at least MIN_CHECK_QUESTIONS questions were asked and each one's latest answer is correct.
 */
export async function passCheck(number: number, dto: PassDto) {
  const story = await findStory(number);
  if (story.status === "passed") throw new AppError(`Story #${number} is already passed`, 409);
  const summary = await checkSummary(number, dto.date);
  if (!summary.canPass) throw new AppError(`Can't pass story #${number} yet: ${summary.blockers.join("; ")}`, 400);

  const { content } = await getDocument(story.documentId);
  const section = [
    `## ✅ HLD check passed (${dto.date})`,
    "",
    ...summary.questions.map((q) => `- ${q.question}${q.tries > 1 ? ` (correct on try ${q.tries})` : ""}`),
    ...(dto.note ? ["", `**Verdict:** ${dto.note}`] : []),
  ];
  await updateDocument(story.documentId, { content: `${content.trimEnd()}\n\n${section.join("\n")}\n` });
  await prisma.story.update({ where: { documentId: story.documentId }, data: { status: "passed", passedAt: dto.date } });
  return getStory(number);
}

// ─── Backlog ──────────────────────────────────────────────────────────────────

export const listIdeas = (track?: StoryTrack) => prisma.storyIdea.findMany({ where: { usedOn: null, track }, orderBy: { id: "asc" } });

export const createIdea = (topic: string, track?: StoryTrack) =>
  prisma.storyIdea.create({ data: { topic, track: track ?? trackOf(topic) } });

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
    "| # | Round | Date | Topic | One-line takeaway | Status | Shown |",
    "|---|---|---|---|---|---|---|",
    ...stories.map(
      (s) =>
        `| ${s.number} | ${s.track === "fsd" ? "Frontend SD" : "HLD"} | ${s.date ?? "—"} | ${cell(s.title)} | ${cell(s.takeaway)} | ${s.status === "passed" ? "✅ passed" : s.status === "written" ? "✍️ written, check pending" : "⏳ skipped"} | ${s.shownCount} |`
    ),
    "",
    "## Backlog",
    "",
    ...ideas.map((i) => `- (${i.id}) [${i.track === "fsd" ? "Frontend SD" : "HLD"}] ${i.topic}`),
    "",
  ].join("\n");
}
