import { z } from "@server/lib/zod";

/** "databases" is the shared fundamentals; the other database tracks each have their own tab. */
export const TRACKS = [
  "dsa", "lld", "hld", "fsd", "python", "node",
  "databases", "sql", "postgresql", "mongodb", "redis",
] as const;

export const trackParams = z.object({ track: z.enum(TRACKS) });
export const conceptParams = trackParams.extend({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase words joined by hyphens").max(80),
});

export const saveConceptBody = z
  .object({
    position: z.number().int().positive(),
    group: z.string().trim().min(1).max(80),
    title: z.string().trim().min(1).max(160),
    summary: z.string().trim().min(1).max(300),
    bodyMd: z.string().trim().min(1),
    questions: z
      .array(z.object({ question: z.string().trim().min(1), answerMd: z.string().trim().min(1) }))
      .min(1),
  })
  .openapi("SaveConcept");

export type Track = z.infer<typeof trackParams>["track"];
export type SaveConceptDto = z.infer<typeof saveConceptBody>;
