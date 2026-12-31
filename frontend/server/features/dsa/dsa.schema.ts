import { z } from "@server/lib/zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

// ─── Params & Query ───────────────────────────────────────────────────────────

/** A problem is addressed by its LeetCode number ("11") or its id (for rows without one). */
export const problemRefParams = z.object({ ref: z.string().min(1) }).openapi("ProblemRefParams");
export const attemptIdParams = z.object({ id: z.coerce.number().int() }).openapi("AttemptIdParams");
export const learningParams = z.object({ number: z.coerce.number().int() }).openapi("LearningParams");

export const listProblemsQuery = z.object({
  week: z.coerce.number().int().optional(),
  status: z.enum(["Pending", "Cleared"]).optional(),
});

export const dueQuery = z.object({ date: date.optional() });

// ─── Bodies ───────────────────────────────────────────────────────────────────

export const createWeekBody = z
  .object({ week: z.number().int().positive(), title: z.string().min(1) })
  .openapi("CreateDsaWeek");

const problemFields = {
  week: z.number().int().positive(),
  day: z.number().int().positive(),
  slot: z.string().min(1),
  lcNumber: z.number().int().positive().nullable(),
  title: z.string().min(1),
  url: z.string().url().nullable(),
  level: z.enum(["Easy", "Medium", "Hard"]),
  pattern: z.string(),
  status: z.enum(["Pending", "Cleared"]),
  dateSolved: date.nullable(),
  gotItCold: z.boolean().nullable(),
  gotItColdNote: z.string().nullable(),
  resolveDue: date.nullable(),
  expectedMinutes: z.number().int().min(1).max(1440),
  timeTakenMinutes: z.number().int().min(1).max(1440).nullable(), // the last successful solve
  keyTakeaway: z.string(),
  solvedCold: z.string().nullable(),
  nextDue: z.string().nullable(),
  recallCard: z.string().nullable(),
  retentionNotes: z.string().nullable(),
  retroMd: z.string().nullable(),
  solutionMd: z.string().min(1).nullable(), // the approved SDE-2 solution (markdown)
  solutionDate: date.nullable(),
  solutionShownAt: date.nullable(),
};

export const createProblemBody = z
  .object({
    ...problemFields,
    lcNumber: problemFields.lcNumber.optional(),
    url: problemFields.url.optional(),
    status: problemFields.status.default("Pending"),
    keyTakeaway: problemFields.keyTakeaway.default(""),
    expectedMinutes: problemFields.expectedMinutes.optional(), // default: from the level
  })
  .pick({
    week: true,
    day: true,
    slot: true,
    lcNumber: true,
    title: true,
    url: true,
    level: true,
    pattern: true,
    status: true,
    keyTakeaway: true,
    expectedMinutes: true,
  })
  .openapi("CreateDsaProblem");

export const updateProblemBody = z
  .object(problemFields)
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateDsaProblem");

export const putSolutionBody = z
  .object({
    solutionMd: z.string().min(1), // approach, code (TS), complexity, invariant, how to say it
    date: date.optional(), // approval date, default today
  })
  .openapi("PutDsaSolution");

const attemptFields = {
  n: z.number().int().nonnegative(),
  name: z.string().min(1),
  verdict: z.string().min(1),
  note: z.string().nullable(),
  session: z.string().nullable(),
  date: date.nullable(),
  issue: z.string().nullable(),
  why: z.string().nullable(),
  fix: z.string().nullable(),
  bodyMd: z.string(),
};

export const createAttemptBody = z
  .object({
    ...attemptFields,
    n: attemptFields.n.optional(), // default: next trial number
    note: attemptFields.note.optional(),
    session: attemptFields.session.optional(),
    date: attemptFields.date.optional(),
    issue: attemptFields.issue.optional(),
    why: attemptFields.why.optional(),
    fix: attemptFields.fix.optional(),
    bodyMd: attemptFields.bodyMd.default(""),
  })
  .openapi("CreateDsaAttempt");

export const updateAttemptBody = z
  .object(attemptFields)
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateDsaAttempt");

export const createLearningBody = z
  .object({
    number: z.number().int().positive().optional(), // default: next number
    title: z.string().min(1),
    bodyMd: z.string().min(1),
    lcRefs: z.array(z.number().int()).default([]),
  })
  .openapi("CreateDsaLearning");

export const updateLearningBody = z
  .object({
    title: z.string().min(1),
    bodyMd: z.string().min(1), // replaces the whole body
    appendMd: z.string().min(1), // added at the end, e.g. a new example
    repeated: z.boolean(), // true = this mistake happened again: repeatCount + 1
    lcRefs: z.array(z.number().int()), // merged into the existing refs
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .refine((b) => !(b.bodyMd && b.appendMd), "Send bodyMd or appendMd, not both")
  .openapi("UpdateDsaLearning");

export type CreateProblemDto = z.infer<typeof createProblemBody>;
export type UpdateProblemDto = z.infer<typeof updateProblemBody>;
export type CreateAttemptDto = z.infer<typeof createAttemptBody>;
export const solutionShownBody = z.object({ date: date.optional() }).openapi("DsaSolutionShown");

export type PutSolutionDto = z.infer<typeof putSolutionBody>;
export type UpdateAttemptDto = z.infer<typeof updateAttemptBody>;
export type CreateLearningDto = z.infer<typeof createLearningBody>;
export type UpdateLearningDto = z.infer<typeof updateLearningBody>;
