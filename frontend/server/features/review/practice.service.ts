import { askClaude } from "@server/lib/claude";
import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";
import { todayIso } from "@server/features/dsa/dsa.service";
import { getDocument } from "@server/features/documents/documents.service";
import { DAILY_DECK, ensureRolledOver, recordResult } from "./review.service";

/**
 * Recall practice from the dashboard (Recall cards → Practise): the student types an answer,
 * Claude grades it against the student's own notes behind the card, and the grade moves the
 * card through the normal Leitner rules. The student never grades themselves.
 */

export const PRACTICE_SOURCE = "dashboard practice";
/** Cards a day's practice aims for: the whole day's deck (unanswered ones roll to the next free day). */
export const DAILY_GOAL = DAILY_DECK;

const SYSTEM = `You grade spaced-recall answers for a full stack developer preparing for SDE-2 interviews (JS/TS, Indian product companies).
Each card is a question the student must answer from memory, as they would say it out loud to an interviewer. You get the card, the student's own notes behind it, and their typed answer.

Grading (what an interviewer would accept):
- correct: the key idea in their own words, with the reason when the question asks why or how. Short and informal is fine; a small imprecision that doesn't change the idea is fine.
- partial: the right direction, but a piece the question asks for is missing or vague (a missing reason, one of two parts, no complexity when asked).
- missed: wrong, a guess, empty, "I don't know", or only restating the question.
The notes show what the card is testing. Don't mark an equally valid answer wrong because it differs from the notes.

Write plain short sentences.
- feedback: 1-3 lines. What was right, then exactly what was missing or wrong.
- modelAnswer: the answer you'd want to hear, 2-5 lines, in the student's terms where the notes have them. Use markdown and inline code where useful.`;

const schema = {
  type: "object",
  properties: {
    grade: { type: "string", enum: ["correct", "partial", "missed"] },
    feedback: { type: "string" },
    modelAnswer: { type: "string" },
  },
  required: ["grade", "feedback", "modelAnswer"],
};

type Grade = { grade: "correct" | "partial" | "missed"; feedback: string; modelAnswer: string };

/** The student's notes the card points at: DSA learnings §n, LC problems, the story file. */
async function notesFor(sourceMd: string): Promise<string> {
  const parts: string[] = [];
  if (/learnings/i.test(sourceMd) && !/lld|hld/i.test(sourceMd)) {
    const numbers = [...new Set([...sourceMd.matchAll(/§(\d+)/g)].map((m) => Number(m[1])))];
    const learnings = await prisma.dsaLearning.findMany({ where: { number: { in: numbers } } });
    parts.push(...learnings.map((l) => `## DSA learning §${l.number}: ${l.title}\n\n${l.bodyMd.slice(0, 6_000)}`));
  }
  const lcs = [...new Set([...sourceMd.matchAll(/LC (\d+)/g)].map((m) => Number(m[1])))];
  if (lcs.length) {
    const problems = await prisma.dsaProblem.findMany({ where: { lcNumber: { in: lcs } } });
    parts.push(
      ...problems.map((p) =>
        [`## LC ${p.lcNumber} ${p.title} (${p.pattern})`, p.keyTakeaway && `Key takeaway: ${p.keyTakeaway}`, p.recallCard && `Recall card: ${p.recallCard}`]
          .filter(Boolean)
          .join("\n")
      )
    );
  }
  const storyFile = sourceMd.match(/stories\/([^)\s]+\.md)/)?.[1];
  if (storyFile) {
    const doc = await prisma.document.findFirst({ where: { sourcePath: { endsWith: `/${storyFile}` } } });
    if (doc) parts.push(`## Story: ${doc.title}\n\n${(await getDocument(doc.id)).content.slice(0, 10_000)}`);
  }
  return parts.join("\n\n");
}

const busy = new Set<string>(); // one grading per card at a time (double clicks)

/** Grades a typed answer with Claude and records it like any other result. */
export async function gradeAnswer(code: string, answer: string) {
  if (busy.has(code)) throw new AppError("Still grading your last answer", 409);
  busy.add(code);
  try {
    const card = await prisma.reviewCard.findUnique({ where: { code } });
    if (!card) throw new AppError(`Review card ${code} not found`, 404);
    const notes = await notesFor(card.sourceMd);
    const prompt = [
      `# Card ${card.code} (${card.type})`,
      card.cue,
      "",
      "# The student's notes behind this card",
      notes || "none: grade from your own knowledge",
      "",
      "# The student's answer (typed from memory)",
      answer.trim() || "(empty)",
    ].join("\n");
    const r = await askClaude<Grade>(prompt, schema, SYSTEM);
    const feedback = `${r.feedback}\n\n**Model answer:** ${r.modelAnswer}`;
    const updated = await recordResult(code, { result: r.grade, source: PRACTICE_SOURCE });
    // recordResult keeps the box move; the typed answer and feedback go on that same history row
    const row = await prisma.reviewResult.findFirst({ where: { cardCode: code }, orderBy: { id: "desc" } });
    if (row) await prisma.reviewResult.update({ where: { id: row.id }, data: { answer, feedback } });
    return { code, grade: r.grade, feedback: r.feedback, modelAnswer: r.modelAnswer, box: updated.box, nextDue: updated.nextDue, retired: updated.retired };
  } finally {
    busy.delete(code);
  }
}

/** How much of today's practice is done, for the Today page and the practice header. */
export async function practiceToday(date = todayIso()) {
  await ensureRolledOver();
  const graded = await prisma.reviewResult.count({ where: { date, source: PRACTICE_SOURCE } });
  return { date, graded, goal: DAILY_GOAL };
}
