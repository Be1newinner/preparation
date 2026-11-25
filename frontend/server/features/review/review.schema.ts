import { z } from "@server/lib/zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
export const resultEnum = z.enum(["correct", "partial", "missed"]);

export const cardCodeParams = z.object({ code: z.string().regex(/^Q\d+$/, "Card codes look like Q12") });

export const listCardsQuery = z.object({
  due: date.optional(), // only cards due on or before this date
  type: z.string().optional(),
  includeRetired: z.enum(["true", "false"]).optional(),
});

export const createCardBody = z
  .object({
    code: z.string().regex(/^Q\d+$/).optional(), // default: next free Q number
    cue: z.string().min(1),
    type: z.string().min(1),
    sourceMd: z.string().default(""),
    box: z.number().int().min(1).max(5).default(1),
    nextDue: date.nullable().optional(), // default: tomorrow
    holdNote: z.string().nullable().optional(),
  })
  .openapi("CreateReviewCard");

export const updateCardBody = z
  .object({
    cue: z.string().min(1),
    type: z.string().min(1),
    sourceMd: z.string(),
    box: z.number().int().min(1).max(5),
    nextDue: date.nullable(),
    holdNote: z.string().nullable(),
    retired: z.boolean(),
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateReviewCard");

export const recordResultBody = z
  .object({
    result: resultEnum,
    date: date.optional(), // default: today
    source: z.string().optional(), // "warm-up", "day-review quiz"
  })
  .openapi("RecordReviewResult");

/** A typed answer for Claude to grade (dashboard practice). */
export const gradeAnswerBody = z.object({ answer: z.string().max(4000) }).openapi("GradeRecallAnswer");

export const stateBody = z.object({ value: z.string() }).openapi("AppStateValue");
export const stateKeyParams = z.object({ key: z.string().regex(/^[a-z0-9.-]+$/) });

export type CreateCardDto = z.infer<typeof createCardBody>;
export type UpdateCardDto = z.infer<typeof updateCardBody>;
export type RecordResultDto = z.infer<typeof recordResultBody>;
