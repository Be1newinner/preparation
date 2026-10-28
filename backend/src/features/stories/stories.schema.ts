import { z } from "@/lib/zod.js";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const storyNumberParams = z.object({ number: z.coerce.number().int().positive() });
export const ideaIdParams = z.object({ id: z.coerce.number().int().positive() });

export const listStoriesQuery = z.object({ status: z.enum(["skipped", "written"]).optional() });

/** The oldest ⏳ skipped story, leaving out the ones today's lesson already uses. */
export const nextRepeatQuery = z.object({
  exclude: z
    .string()
    .regex(/^\d+(,\d+)*$/, "Comma-separated story numbers")
    .optional(),
});

export const createStoryBody = z
  .object({
    date: date, // the day it's first presented
    title: z.string().min(1), // "Twitter Home Timeline: Fan-out on Write vs Read"
    category: z.string().nullable().optional(), // "Backend HLD (feed systems)"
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

export const appendBody = z
  .object({ markdown: z.string().min(1) }) // e.g. follow-up answers asked for later
  .openapi("StoryAppend");

export const updateStoryBody = z
  .object({
    title: z.string().min(1),
    category: z.string().nullable(),
    takeaway: z.string().min(1),
    content: z.string().min(1), // replaces the whole body
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateStory");

export const createIdeaBody = z.object({ topic: z.string().min(1) }).openapi("CreateStoryIdea");

export type CreateStoryDto = z.infer<typeof createStoryBody>;
export type WriteUpDto = z.infer<typeof writeUpBody>;
export type UpdateStoryDto = z.infer<typeof updateStoryBody>;
