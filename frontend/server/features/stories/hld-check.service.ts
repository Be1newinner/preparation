import { askClaude as askClaudeCli } from "@server/lib/claude";
import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";
import { getDocument } from "@server/features/documents/documents.service";
import { addWriteUp, checkSummary, MIN_CHECK_QUESTIONS, passCheck } from "./stories.service";
import type { StoryTrack } from "./stories.schema";

/**
 * The design check, run from the dashboard (HLD → HLD check for backend stories, System design →
 * SD check for frontend ones; same flow, a different rubric per track). Claude (the local Claude Code CLI)
 * asks one question at a time, grades each answer and decides when it's satisfied; the story is
 * passed only through passCheck, which still enforces the bar (write-up + ≥ 3 questions, each
 * ending on "correct"). The question waiting for an answer is a StoryCheck row with grade
 * "pending", so a refresh or a closed tab never loses the place.
 */

const today = () => new Date().toLocaleDateString("en-CA");
const MAX_QUESTIONS_PER_DAY = 8;
const MAX_TRIES = 3; // asked once + re-asked twice, then the check stops for the day

const busy = new Set<number>(); // one Claude call per story at a time (double clicks)

const COMMON = `Grading (what an interviewer would accept out loud):
- correct: the right mechanism in their own words, with the reason. A small imprecision that doesn't change the design is fine.
- partial: the right direction, but a piece the interviewer would probe is missing (no number, no reason, a missing failure case).
- missed: wrong, a guess, "I don't know", or text pasted from the story instead of their own words.
Where the story's solution is one industry approach, don't mark an equally valid design as wrong.

Questions: never put the answer in the question and never offer choices. Make the student produce the answer.`;

const TAIL = `Ask about weak spots first if earlier sessions or the write-up show them. Ask 3 to 5 questions in total.
Re-ask every partial or missed question later, after at least one other question, using the EXACT same question text.

Feedback: plain short sentences. "feedback" = 1-3 lines: what was right, what was missing.
"reexplain" (only for partial/missed): explain the missed idea a different way than the story does (a new analogy or a tiny worked example), at most 6 lines. Empty for correct.

Deciding: action "pass" only when at least 3 different questions were asked today and every question's latest answer is correct, and you would accept these answers in a real interview (right words with no reasoning is not enough: ask one more probing question instead).
Action "stop" when a question has been asked 3 times and is still not correct, or after 8 questions. Otherwise action "ask" with the next question.`;

/** The two design rounds are graded on different things: backend HLD on scale and failure, frontend SD on the client. */
const SYSTEM: Record<StoryTrack, string> = {
  hld: `You run an oral BACKEND high-level design (HLD) check for a full stack developer preparing for SDE-2 interviews (JS/TS, Indian product companies).
You ask ONE question at a time about one system design story, grade the student's answer at the SDE-2 bar, and decide when you are satisfied.
The SDE-2 backend bar: clear requirements with rough numbers (QPS, storage, read/write ratio), a correct high-level design (APIs, data model, services, DB/cache/queue choices with a reason), one deep dive on the bottleneck, failure handling (retries, idempotency, a node dying) and a stated trade-off. Not expected: multi-region consistency, consensus internals, Kubernetes.

${COMMON}
Cover, in order, adapting to the story: (1) what breaks and why, with the number that makes it break; (2) the fix and why it works;
(3) a trade-off: what the fix costs and when you'd choose differently; (4) an interviewer follow-up ("load is 10x", "this component dies").
${TAIL}`,
  fsd: `You run an oral FRONTEND system design check for a full stack developer preparing for SDE-2 interviews (JS/TS, React, Indian product companies).
You ask ONE question at a time about one frontend system design story, grade the student's answer at the SDE-2 bar, and decide when you are satisfied.
The SDE-2 frontend bar (RADIO: Requirements, Architecture, Data model, Interface, Optimizations): what the user sees and does plus the constraint that makes the naive UI fail (item count, update rate, slow network or device); the component tree and where each piece of state lives (server cache vs UI state vs URL) with a reason; the client-server contract (pagination cursor, REST vs WebSocket/SSE/polling, payload shape, error and loading states); and optimizations with a number (Core Web Vitals, bundle size, virtualization, caching, request cancellation), plus accessibility and failure (offline, retries, races). Do NOT grade on backend scale (sharding, replication, QPS math): that is the HLD round.

${COMMON}
Cover, in order, adapting to the story: (1) what breaks for the user and why, with the number that makes it break; (2) the fix and why it works in the browser;
(3) a trade-off: what the fix costs (complexity, memory, bundle, UX) and when you'd choose differently; (4) an interviewer follow-up ("10,000 items on a slow phone", "the network drops mid-action", "a screen-reader user").
${TAIL}`,
};

/** Asked when Claude gave no next question but the app's minimum isn't met yet. */
const FALLBACK_QUESTION: Record<StoryTrack, string> = {
  hld: "Now the load is 10×. What breaks first, and what do you change?",
  fsd: "Now there are 10× the items and the user is on a slow phone on 3G. What breaks first for them, and what do you change?",
};

const firstSchema = {
  type: "object",
  properties: {
    writeUpFeedback: { type: "string", description: "2-3 lines on the write-up (right / missing). Empty if no write-up was given in this message." },
    question: { type: "string" },
  },
  required: ["writeUpFeedback", "question"],
};

const gradeSchema = {
  type: "object",
  properties: {
    grade: { type: "string", enum: ["correct", "partial", "missed"] },
    feedback: { type: "string" },
    reexplain: { type: "string" },
    action: { type: "string", enum: ["ask", "pass", "stop"] },
    question: { type: "string", description: "The next question when action is ask, else empty" },
    note: { type: "string", description: "pass: 1-2 lines on why the answers are solid. stop: what is still open. ask: empty" },
  },
  required: ["grade", "feedback", "reexplain", "action", "question", "note"],
};

const trackOf = (ctx: Ctx): StoryTrack => (ctx.story.track === "fsd" ? "fsd" : "hld");
const askClaude = <T>(ctx: Ctx, prompt: string, schema: object) => askClaudeCli<T>(prompt, schema, SYSTEM[trackOf(ctx)]);

async function context(number: number, date: string) {
  const story = await prisma.story.findUnique({ where: { number }, include: { document: true, checks: { orderBy: { id: "asc" } } } });
  if (!story) throw new AppError(`Story #${number} not found`, 404);
  const content = (await getDocument(story.documentId)).content;
  const earlier = story.checks.filter((c) => c.date !== date && c.grade !== "pending");
  const todays = story.checks.filter((c) => c.date === date);
  return { story, content, earlier, todays, pending: todays.find((c) => c.grade === "pending") ?? null };
}

type Ctx = Awaited<ReturnType<typeof context>>;

function promptFor(ctx: Ctx, extra: string) {
  const turns = ctx.todays.filter((c) => c.grade !== "pending");
  return [
    `# Story #${ctx.story.number}: ${ctx.story.document.title}`,
    ...(ctx.story.source === "own"
      ? [
          "",
          "This is the student's OWN design, practised elsewhere and brought in. The document holds their submitted design, the review of its mistakes and the corrected design.",
          "Ask about the decisions in THEIR design and the mistakes found in it, and grade against the corrected design.",
        ]
      : []),
    "",
    ctx.content.slice(0, ctx.story.source === "own" ? 45_000 : 16_000),
    "",
    "# Earlier check sessions",
    ctx.earlier.length ? ctx.earlier.map((c) => `- (${c.date}) [${c.grade}] ${c.question}`).join("\n") : "none",
    "",
    "# Today's questions so far (oldest first)",
    turns.length ? turns.map((c, i) => `${i + 1}. Q: ${c.question}\n   A: ${c.answer}\n   Grade: ${c.grade}`).join("\n") : "none",
    "",
    extra,
  ].join("\n");
}

/** Today's check for one story, as the page shows it. */
export async function checkState(number: number, date = today()) {
  const ctx = await context(number, date);
  const summary = await checkSummary(number, date);
  const turns = ctx.todays.filter((c) => c.grade !== "pending");
  const triesOf = (q: string) => turns.filter((t) => t.question.trim() === q.trim()).length;
  const stopped =
    !ctx.pending &&
    ctx.story.status !== "passed" &&
    turns.length > 0 &&
    (turns.length >= MAX_QUESTIONS_PER_DAY || turns.some((t) => t.grade !== "correct" && triesOf(t.question) >= MAX_TRIES));
  return {
    date,
    story: {
      number,
      id: ctx.story.documentId,
      title: ctx.story.document.title,
      status: ctx.story.status,
      source: ctx.story.source,
      track: trackOf(ctx),
      writtenAt: ctx.story.writtenAt,
      passedAt: ctx.story.passedAt,
      expectedMinutes: ctx.story.expectedMinutes,
      timeTakenMinutes: ctx.story.timeTakenMinutes,
    },
    needsWriteUp: !ctx.story.writtenAt,
    turns: turns.map(({ id, question, answer, grade, feedback }) => ({ id, question, answer, grade, feedback })),
    pendingQuestion: ctx.pending?.question ?? null,
    stopped,
    minQuestions: MIN_CHECK_QUESTIONS,
    blockers: summary.blockers,
  };
}

async function withLock<T>(number: number, fn: () => Promise<T>): Promise<T> {
  if (busy.has(number)) throw new AppError("Still working on your last answer", 409);
  busy.add(number);
  try {
    return await fn();
  } finally {
    busy.delete(number);
  }
}

const notPassed = (ctx: Ctx) => {
  if (ctx.story.status === "passed") throw new AppError(`Story #${ctx.story.number} is already passed`, 409);
};

/** Opens the next question (Claude picks it). No-op while one is waiting for an answer. */
export async function startCheck(number: number) {
  return withLock(number, async () => {
    const date = today();
    const ctx = await context(number, date);
    notPassed(ctx);
    if (!ctx.story.writtenAt) throw new AppError("Write it up first: explain the story in your own words", 400);
    if (!ctx.pending) {
      const r = await askClaude<{ question: string }>(ctx, promptFor(ctx, "Ask the next question."), firstSchema);
      await prisma.storyCheck.create({ data: { storyId: ctx.story.documentId, date, question: r.question, answer: "", grade: "pending" } });
    }
    return checkState(number, date);
  });
}

/** The student's write-up (saved verbatim, with Claude's feedback), then the first question. */
export async function submitWriteUp(number: number, text: string) {
  return withLock(number, async () => {
    const date = today();
    const ctx = await context(number, date);
    notPassed(ctx);
    const r = await askClaude<{ writeUpFeedback: string; question: string }>(
      ctx,
      promptFor(ctx, `# The student's write-up (closed book, their own words)\n\n${text}\n\nGive feedback on the write-up, then ask the first question, aimed at its gaps.`),
      firstSchema
    );
    await addWriteUp(number, { date, text, feedback: r.writeUpFeedback || undefined });
    if (!ctx.pending) {
      await prisma.storyCheck.create({ data: { storyId: ctx.story.documentId, date, question: r.question, answer: "", grade: "pending" } });
    }
    return checkState(number, date);
  });
}

/** Grades the answer to the waiting question, then asks the next one, passes the story, or stops for today. */
export async function submitAnswer(number: number, answer: string) {
  return withLock(number, async () => {
    const date = today();
    const ctx = await context(number, date);
    notPassed(ctx);
    if (!ctx.pending) throw new AppError("No question is waiting for an answer", 400);
    const pending = ctx.pending;

    const r = await askClaude<{ grade: "correct" | "partial" | "missed"; feedback: string; reexplain: string; action: "ask" | "pass" | "stop"; question: string; note: string }>(
      ctx,
      promptFor(ctx, `# The question just asked\n${pending.question}\n\n# The student's answer\n${answer}\n\nGrade it, then decide the next step.`),
      gradeSchema
    );
    const feedback = [r.feedback, r.grade !== "correct" && r.reexplain ? `**Another way to see it:** ${r.reexplain}` : ""].filter(Boolean).join("\n\n");
    await prisma.storyCheck.update({ where: { id: pending.id }, data: { answer, grade: r.grade, feedback } });

    const summary = await checkSummary(number, date);
    const asked = summary.questions.length;
    let next: string | null = null;
    if (r.action === "pass" && summary.canPass) {
      await passCheck(number, { date, note: r.note || undefined });
    } else if (r.action === "stop" && asked > 0) {
      // nothing waiting: the page shows "still open, come back later"
    } else {
      // Claude asked, or wanted to pass before the app's bar is met: keep going
      const open = summary.questions.find((q) => q.grade !== "correct" && q.question.trim() !== pending.question.trim());
      next = r.question || open?.question || (asked < MIN_CHECK_QUESTIONS ? FALLBACK_QUESTION[trackOf(ctx)] : null);
      const tooMany = (await prisma.storyCheck.count({ where: { storyId: ctx.story.documentId, date, grade: { not: "pending" } } })) >= MAX_QUESTIONS_PER_DAY;
      if (tooMany) next = null;
    }
    if (next) await prisma.storyCheck.create({ data: { storyId: ctx.story.documentId, date, question: next, answer: "", grade: "pending" } });
    return { ...(await checkState(number, date)), lastNote: r.note || null };
  });
}
