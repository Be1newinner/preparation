import { askClaude } from "@/lib/claude.js";
import { prisma } from "@/lib/db.js";
import { listProblems } from "@/features/design/design.service.js";
import { createOwnStory } from "./stories.service.js";
import type { OwnHldDto } from "./stories.schema.js";

/**
 * "Bring your own HLD" (HLD → HLD check): the student practised a design somewhere else and writes it
 * here in detail. Two Claude calls:
 *   1. titles only: is a similar HLD already in the app? (stories + the HLD plan; no bodies are read)
 *   2. review: the mistakes, the corrected HLD, then the first check question.
 * The HLD, the review and the correction are stored as one markdown document whether or not the check
 * is later passed; only a passed check marks it learnt (hld-check.service → passCheck).
 */

const today = () => new Date().toLocaleDateString("en-CA");

const SIMILAR_SYSTEM = `You compare the title of a system design with a list of titles already studied.
Report only an existing title that is the same system or the same core problem (e.g. "Design Twitter" vs "Twitter Home Timeline: Fan-out on Write vs Read").
A different system that merely shares a component (both use a cache) is not similar. Return an empty list when nothing is similar.`;

const similarSchema = {
  type: "object",
  properties: {
    similar: {
      type: "array",
      items: {
        type: "object",
        properties: {
          index: { type: "integer", description: "Index of the existing title in the list" },
          why: { type: "string", description: "One short sentence" },
        },
        required: ["index", "why"],
      },
    },
  },
  required: ["similar"],
};

const REVIEW_SYSTEM = `You review a system design (HLD) that a full stack developer preparing for SDE-2 interviews (JS/TS, Indian product companies) practised elsewhere.
Judge it at the SDE-2 bar: requirements and scale numbers, APIs, data model, the main components, the bottleneck and how it is fixed, failure cases, trade-offs.
Be specific and honest. A mistake is something wrong or missing that an interviewer would probe; say what is wrong, why, and the fix. Do not pad with praise or invent mistakes.
Then write the corrected HLD in markdown, in the student's own structure where possible, keeping what is right and fixing what is wrong. Where a company's real internals are not public, say it is a common approach.
Finally ask the FIRST question of an oral check about THIS design (not a generic one): aim it at its weakest decision. Never put the answer in the question and never offer choices.`;

const reviewSchema = {
  type: "object",
  properties: {
    category: { type: "string", description: 'e.g. "Backend HLD (feed systems)"' },
    takeaway: { type: "string", description: "One line: the core idea of this design" },
    verdict: { type: "string", description: "2-3 lines: overall quality at the SDE-2 bar" },
    mistakes: {
      type: "array",
      items: {
        type: "object",
        properties: { mistake: { type: "string" }, why: { type: "string" }, fix: { type: "string" } },
        required: ["mistake", "why", "fix"],
      },
    },
    correctedMd: { type: "string", description: "The corrected HLD as markdown (## sections)" },
    question: { type: "string" },
  },
  required: ["category", "takeaway", "verdict", "mistakes", "correctedMd", "question"],
};

type Review = {
  category: string;
  takeaway: string;
  verdict: string;
  mistakes: { mistake: string; why: string; fix: string }[];
  correctedMd: string;
  question: string;
};

export type OwnHldResult =
  | { status: "similar"; similar: { number: number | null; title: string; why: string; where: "story" | "plan" }[] }
  | { status: "created"; number: number };

/** Titles only: past stories and the HLD plan. Nothing else is read. */
async function knownTitles() {
  const [stories, plan] = await Promise.all([
    prisma.story.findMany({ where: { number: { not: null } }, select: { number: true, document: { select: { title: true } } }, orderBy: { number: "asc" } }),
    listProblems("hld"),
  ]);
  return [
    ...stories.map((s) => ({ number: s.number, title: s.document.title, where: "story" as const })),
    ...plan.map((p) => ({ number: p.number, title: p.name, where: "plan" as const })),
  ];
}

export async function submitOwnHld(dto: OwnHldDto): Promise<OwnHldResult> {
  if (!dto.force) {
    const known = await knownTitles();
    const r = await askClaude<{ similar: { index: number; why: string }[] }>(
      `# New HLD title\n${dto.title}\n\n# Titles already in the app\n${known.map((k, i) => `${i}. ${k.title}`).join("\n")}`,
      similarSchema,
      SIMILAR_SYSTEM
    );
    const similar = r.similar.flatMap((x) => (known[x.index] ? [{ number: known[x.index].number, title: known[x.index].title, why: x.why, where: known[x.index].where }] : []));
    if (similar.length) return { status: "similar", similar };
  }

  const review = await askClaude<Review>(`# Title\n${dto.title}\n\n# The student's HLD (their words)\n\n${dto.text}`, reviewSchema, REVIEW_SYSTEM);

  const date = today();
  const content = [
    `# ${dto.title}`,
    "",
    `**Category:** ${review.category} · **Source:** my own HLD, practised elsewhere (${date})`,
    "",
    `**Takeaway:** ${review.takeaway}`,
    "",
    `## 📝 My HLD (as submitted)`,
    "",
    dto.text,
    "",
    `## 🔍 Review`,
    "",
    review.verdict,
    "",
    ...(review.mistakes.length
      ? review.mistakes.flatMap((m, i) => [`${i + 1}. **${m.mistake}**`, `   - *Why it matters:* ${m.why}`, `   - *Fix:* ${m.fix}`])
      : ["No real mistakes found."]),
    "",
    `## ✅ Corrected HLD`,
    "",
    review.correctedMd,
  ].join("\n");

  const number = await createOwnStory({ date, title: dto.title, takeaway: review.takeaway, category: review.category, content });
  const story = await prisma.story.findUniqueOrThrow({ where: { number } });
  await prisma.storyCheck.create({ data: { storyId: story.documentId, date, question: review.question, answer: "", grade: "pending" } });
  return { status: "created", number };
}
