import { z } from "@server/lib/zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const storyNumberParams = z.object({ number: z.coerce.number().int().positive() });
export const ideaIdParams = z.object({ id: z.coerce.number().int().positive() });

/** skipped ⏳ → written ✍️ (write-up saved) → passed ✅ (HLD check passed: learnt) */
export const storyStatus = z.enum(["skipped", "written", "passed"]);
export type StoryStatus = z.infer<typeof storyStatus>;

/** daily = the app's stories (default, the log); own = HLDs the student brought in from elsewhere */
export const storySource = z.enum(["daily", "own"]);
export type StorySource = z.infer<typeof storySource>;

/** hld = backend high-level design round · fsd = frontend system design round */
export const storyTrack = z.enum(["hld", "fsd"]);
export type StoryTrack = z.infer<typeof storyTrack>;

/** No track given on a new story: a "Frontend …" category is the frontend round, everything else backend. */
export const trackOf = (category?: string | null): StoryTrack => (/^\s*frontend/i.test(category ?? "") ? "fsd" : "hld");

export const listStoriesQuery = z.object({ status: storyStatus.optional(), source: storySource.optional(), track: storyTrack.optional() });

/** The oldest ⏳ skipped story, leaving out the ones today's lesson already uses. */
export const nextRepeatQuery = z.object({
  exclude: z
    .string()
    .regex(/^\d+(,\d+)*$/, "Comma-separated story numbers")
    .optional(),
  track: storyTrack.optional(), // only that round's stories; omit for either
});

export const createStoryBody = z
  .object({
    date: date, // the day it's first presented
    title: z.string().min(1), // "Twitter Home Timeline: Fan-out on Write vs Read"
    category: z.string().nullable().optional(), // "Backend HLD (feed systems)"
    track: storyTrack.optional(), // default: from the category ("Frontend …" → fsd, else hld)
    takeaway: z.string().min(1), // one line, for the log
    content: z.string().min(1), // the full write-up in markdown: story, follow-ups, recall card
    ideaId: z.number().int().positive().optional(), // the backlog idea it comes from
  })
  .openapi("CreateStory");

export const shownBody = z.object({ date: date }).openapi("StoryShown");

export const writeUpBody = z
  .object({
    date: date,
    text: z.string().min(1), // the student's own words, verbatim
    feedback: z.string().min(1).optional(), // 2–3 lines: ✅ right / 🟡 missing X
  })
  .openapi("StoryWriteUp");

/** One question of an /hld-check: asked by Claude, answered by the student, graded by Claude. */
export const checkAnswerBody = z
  .object({
    date: date,
    question: z.string().min(1),
    answer: z.string().min(1), // the student's words, verbatim
    grade: z.enum(["correct", "partial", "missed"]),
    feedback: z.string().min(1).optional(),
  })
  .openapi("StoryCheckAnswer");

/** The student's text in the dashboard check: a write-up or an answer. */
export const checkTextBody = z.object({ text: z.string().trim().min(1).max(5000) }).openapi("StoryCheckText");

export const checkSummaryQuery = z.object({ date: date });

export const passBody = z
  .object({ date: date, note: z.string().min(1).optional() }) // note: 1–2 lines on why Claude is satisfied
  .openapi("StoryPass");

export const appendBody = z
  .object({ markdown: z.string().min(1) }) // e.g. follow-up answers asked for later
  .openapi("StoryAppend");

export const updateStoryBody = z
  .object({
    title: z.string().min(1),
    category: z.string().nullable(),
    track: storyTrack, // move it to the other round
    takeaway: z.string().min(1),
    content: z.string().min(1), // replaces the whole body
    expectedMinutes: z.number().int().min(1).max(1440),
    timeTakenMinutes: z.number().int().min(1).max(1440).nullable(), // the study + check that passed
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateStory");

/** An HLD practised elsewhere, written in detail: Claude reviews it, then checks it with questions. */
export const ownHldBody = z
  .object({
    title: z.string().trim().min(3).max(150),
    text: z.string().trim().min(300, "Give the HLD in detail (requirements, estimates, APIs, data model, components, trade-offs)").max(20_000),
    force: z.boolean().optional(), // true = carry on although a similar HLD already exists
    track: storyTrack.optional(), // hld (default) = a backend HLD; fsd = a frontend system design
  })
  .openapi("OwnHld");

export const listIdeasQuery = z.object({ track: storyTrack.optional() });

export const createIdeaBody = z
  .object({ topic: z.string().min(1), track: storyTrack.optional() }) // default: "Frontend: …" → fsd, else hld
  .openapi("CreateStoryIdea");

export type OwnHldDto = z.infer<typeof ownHldBody>;
export type CreateStoryDto = z.infer<typeof createStoryBody>;
export type WriteUpDto = z.infer<typeof writeUpBody>;
export type UpdateStoryDto = z.infer<typeof updateStoryBody>;
export type CheckAnswerDto = z.infer<typeof checkAnswerBody>;
export type PassDto = z.infer<typeof passBody>;
