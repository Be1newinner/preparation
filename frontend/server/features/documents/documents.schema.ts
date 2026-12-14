import { z } from "@server/lib/zod";
import { KINDS } from "./documents.kinds";

const kinds = Object.keys(KINDS) as [keyof typeof KINDS, ...(keyof typeof KINDS)[]];
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

// ─── Kind-specific columns ────────────────────────────────────────────────────

export const lessonProblem = z.object({
  lcNumber: z.number().int().positive(),
  role: z.enum(["new", "resolve"]),
  optional: z.boolean().default(false),
});

const lessonColumns = {
  weekday: z.string(),
  week: z.number().int().positive().nullable(),
  day: z.number().int().positive().nullable(),
  topic: z.string(),
  tasksTotal: z.number().int().nonnegative(),
  tasksDone: z.number().int().nonnegative(),
  checkInDone: z.boolean(),
  problems: z.array(lessonProblem), // in lesson order; replaces the list on update
};

export const lessonFields = z
  .object({
    ...lessonColumns,
    tasksTotal: lessonColumns.tasksTotal.default(0),
    tasksDone: lessonColumns.tasksDone.default(0),
    checkInDone: lessonColumns.checkInDone.default(false),
    problems: lessonColumns.problems.default([]),
  })
  .openapi("LessonFields");

// Updates send only the fields that change. Built without defaults: Zod 4 fills a default even
// inside .partial(), which would reset the counts and the problem list on every update.
const lessonUpdate = z.object(lessonColumns).partial();

export const storyFields = z
  .object({
    number: z.number().int().positive().nullable().optional(),
    category: z.string().nullable().optional(),
    takeaway: z.string().nullable().optional(),
    status: z.enum(["skipped", "written", "passed", "open"]).optional(),
    shownCount: z.number().int().nonnegative().optional(),
    track: z.enum(["hld", "fsd"]).optional(), // hld = backend HLD, fsd = frontend system design
  })
  .openapi("StoryFields");

export const teamMeetingFields = z.object({ present: z.string() }).openapi("TeamMeetingFields");

// ─── Params, query, bodies ────────────────────────────────────────────────────

export const documentIdParams = z.object({ id: z.string().min(1) }).openapi("DocumentIdParams");

export const listDocumentsQuery = z.object({
  kind: z.enum(kinds).optional(),
  q: z.string().optional(), // title contains
  status: z.enum(["skipped", "written", "passed", "open"]).optional(), // stories only
  track: z.enum(["hld", "fsd"]).optional(), // stories only: backend HLD or frontend system design
  limit: z.coerce.number().int().positive().max(500).optional(),
});

/** date = the day it was read; null = mark unread. */
export const lessonReadBody = z.object({ readAt: date.nullable() }).openapi("LessonReadBody");

export const bySourceQuery = z.object({ path: z.string().min(1) });

export const createDocumentBody = z
  .object({
    kind: z.enum(kinds),
    title: z.string().min(1).optional(), // default: the first "# " heading
    summary: z.string().nullable().optional(), // default: the first plain paragraph
    date: date.nullable().optional(),
    format: z.enum(["md", "json"]).default("md"),
    content: z.union([z.string(), z.record(z.string(), z.unknown()), z.array(z.unknown())]),
    sourcePath: z.string().nullable().optional(),
    lesson: lessonFields.optional(),
    story: storyFields.optional(),
    teamMeeting: teamMeetingFields.optional(),
  })
  .refine((b) => b.format === "json" || typeof b.content === "string", "Markdown content must be a string")
  .openapi("CreateDocument");

export const updateDocumentBody = z
  .object({
    kind: z.enum(kinds), // ignored: a document keeps its kind
    title: z.string().min(1),
    summary: z.string().nullable(),
    date: date.nullable(),
    content: z.union([z.string(), z.record(z.string(), z.unknown()), z.array(z.unknown())]),
    lesson: lessonUpdate,
    story: storyFields,
    teamMeeting: teamMeetingFields,
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, "Send at least one field")
  .openapi("UpdateDocument");

export type ListDocumentsQuery = z.infer<typeof listDocumentsQuery>;
export type CreateDocumentDto = z.infer<typeof createDocumentBody>;
export type UpdateDocumentDto = z.infer<typeof updateDocumentBody>;
export type LessonFields = z.infer<typeof lessonFields>;
export type StoryFields = z.infer<typeof storyFields>;
export type TeamMeetingFields = z.infer<typeof teamMeetingFields>;
