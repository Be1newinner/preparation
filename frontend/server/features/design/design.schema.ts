import { z } from "@server/lib/zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const score = z.number().int().min(1).max(5).nullable();

/** lld = machine coding · hld = backend high-level design · fsd = frontend system design */
export const kindParams = z.object({ kind: z.enum(["lld", "hld", "fsd"]) });
export const numberParams = kindParams.extend({ number: z.coerce.number().int().positive() });
export const runSolutionQuery = z.object({ language: z.enum(["typescript", "python"]).default("typescript") });

export const problemStatus = z.enum(["todo", "in-progress", "practised", "interview-ready"]);
export const verdict = z.enum(["interview-ready", "works-but", "wrong", "pending", "skipped"]);

export const problemTrack = z.enum(["backend", "frontend", "fde"]); // fde = forward deployed engineer
export const problemTier = z.enum(["must-do", "common", "warm-up", "stretch", "core", "extend"]);

export const createProblemBody = z
  .object({
    name: z.string().trim().min(1),
    track: problemTrack,
    testing: z.string().min(1), // what it really tests
    tier: problemTier.nullable().optional(),
    askedAt: z.string().nullable().optional(),
    plannedWeek: z.number().int().positive().nullable().optional(),
    notes: z.string().nullable().optional(), // "Scope: …"
    expectedMinutes: z.number().int().min(1).max(1440).optional(), // default: from kind, track and tier
    questionMd: z.string().trim().min(1).nullable().optional(), // the question as an interviewer would give it
  })
  .openapi("CreateDesignProblem");

export const updateProblemBody = z
  .object({
    tier: problemTier.nullable(),
    status: problemStatus,
    plannedWeek: z.number().int().positive().nullable(),
    notes: z.string().nullable(),
    expectedMinutes: z.number().int().min(1).max(1440),
    timeTakenMinutes: z.number().int().min(1).max(1440).nullable(), // the last successful solve
    questionMd: z.string().trim().min(1).nullable(),
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateDesignProblem");

const sessionFields = {
  date,
  dateNote: z.string().nullable(),
  problemNumber: z.number().int().positive().nullable(), // the build / system it practises
  project: z.string().nullable(),
  projectPath: z.string().nullable(),
  task: z.string().min(1),
  mode: z.string().nullable(),
  timeSpent: z.string().nullable(),
  verdict,
  verdictNote: z.string().nullable(),
  selfScore: score,
  reviewScore: score,
  mainIssue: z.string().nullable(),
  learningRef: z.string().nullable(),
};

export const createSessionBody = z
  .object({ ...sessionFields })
  .partial()
  .required({ date: true, task: true })
  .openapi("CreateDesignSession");

export const updateSessionBody = z
  .object(sessionFields)
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateDesignSession");

export const createLearningBody = z
  .object({ mistake: z.string().min(1), seenIn: z.string().min(1), rule: z.string().min(1) })
  .openapi("CreateDesignLearning");

export const updateLearningBody = z
  .object({
    mistake: z.string().min(1),
    seenIn: z.string().min(1), // replaces it
    appendSeenIn: z.string().min(1), // adds "; <text>" (a repeat)
    rule: z.string().min(1),
    repeated: z.boolean(), // true = it happened again: repeatCount + 1
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateDesignLearning");

export type Kind = z.infer<typeof kindParams>["kind"];
export type CreateProblemDto = z.infer<typeof createProblemBody>;
export type UpdateProblemDto = z.infer<typeof updateProblemBody>;
export type CreateSessionDto = z.infer<typeof createSessionBody>;
export type UpdateSessionDto = z.infer<typeof updateSessionBody>;
export type CreateLearningDto = z.infer<typeof createLearningBody>;
export type UpdateLearningDto = z.infer<typeof updateLearningBody>;
