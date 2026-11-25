import { z } from "@server/lib/zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const idParams = z.object({ id: z.coerce.number().int().positive() });
export const decisionParams = z.object({ number: z.coerce.number().int().positive() });
export const dateParams = z.object({ date });

/** The student writes to the team (dashboard Team page, or restore.sh). */
export const inboxBody = z.object({ text: z.string().trim().min(1).max(4000), date: date.optional() }).openapi("TeamInboxItem");

/** The team's "→ handled" note on an inbox item. */
export const handledBody = z.object({ date, response: z.string().trim().min(1) }).openapi("TeamInboxHandled");

/** active / unclear = still being tested; the rest are closed one way or another. */
export const decisionState = z.enum(["active", "unclear", "kept", "reverted", "vetoed", "closed"]);
export type DecisionState = z.infer<typeof decisionState>;

const decisionFields = {
  state: decisionState.optional(), // default: read from status
  date,
  decision: z.string().min(1),
  proposedBy: z.string().min(1),
  evidence: z.string(),
  filesChanged: z.string(),
  signal: z.string().min(1),
  checkBy: z.string().min(1),
  status: z.string().min(1), // "**Active**" for a new one
};
export const createDecisionBody = z
  .object({ ...decisionFields, status: decisionFields.status.default("**Active**") })
  .openapi("CreateTeamDecision");
export const updateDecisionBody = z.object(decisionFields).partial().openapi("UpdateTeamDecision");

export const rejectedBody = z
  .object({ date, proposal: z.string().min(1), by: z.string().min(1), whyNot: z.string().min(1) })
  .openapi("TeamRejected");

export const createNeedBody = z
  .object({ date, what: z.string().min(1), why: z.string().min(1), status: z.string().min(1).default("Open") })
  .openapi("CreateTeamNeed");
export const updateNeedBody = z
  .object({ status: z.string().min(1), open: z.boolean() })
  .partial()
  .openapi("UpdateTeamNeed");

export const statusBody = z.object({ running: z.boolean() }).openapi("TeamStatus");

export type CreateDecisionDto = z.infer<typeof createDecisionBody>;
export type UpdateDecisionDto = z.infer<typeof updateDecisionBody>;
export type RejectedDto = z.infer<typeof rejectedBody>;
export type CreateNeedDto = z.infer<typeof createNeedBody>;
export type UpdateNeedDto = z.infer<typeof updateNeedBody>;
