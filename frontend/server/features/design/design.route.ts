import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./design.service";
import {
  createLearningBody,
  createSessionBody,
  kindParams,
  numberParams,
  updateLearningBody,
  updateProblemBody,
  updateSessionBody,
  type CreateLearningDto,
  type CreateSessionDto,
  type Kind,
  type UpdateLearningDto,
  type UpdateProblemDto,
  type UpdateSessionDto,
} from "./design.schema";

export const designRouter = Router();

/**
 * Design Routes — mounted at /api/v1/design/:kind   (kind = lld | hld)
 *
 * GET   /:kind/stats                 → counts by status / verdict, current focus, next planned
 * GET   /:kind/problems              → the plan: builds (LLD) or systems (HLD)
 * PATCH /:kind/problems/:number      → status, planned week, notes
 * GET   /:kind/sessions              → the tracker: practice sessions, newest first
 * POST  /:kind/sessions              → log a session (number = next)
 * PATCH /:kind/sessions/:number      → fill in verdict, time, scores, main issue
 * GET   /:kind/learnings             → recurring mistakes
 * POST  /:kind/learnings             → a new kind of mistake
 * PATCH /:kind/learnings/:number     → edit, or mark a repeat (repeated + appendSeenIn)
 * GET   /:kind/export.md             → all three as markdown, for read-only agents
 */

const kind = (req: Request) => req.params.kind as Kind;
const num = (req: Request) => Number(req.params.number);

designRouter.get(
  "/:kind/stats",
  validate({ params: kindParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.getStats(kind(req)), "Stats");
  })
);
designRouter.get(
  "/:kind/problems",
  validate({ params: kindParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listProblems(kind(req)), "Plan");
  })
);
designRouter.patch(
  "/:kind/problems/:number",
  validate({ params: numberParams, body: updateProblemBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(
      res,
      await service.updateProblem(kind(req), num(req), req.body as UpdateProblemDto),
      "Updated"
    );
  })
);
designRouter.get(
  "/:kind/sessions",
  validate({ params: kindParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listSessions(kind(req)), "Sessions");
  })
);
designRouter.post(
  "/:kind/sessions",
  validate({ params: kindParams, body: createSessionBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(
      res,
      await service.createSession(kind(req), req.body as CreateSessionDto),
      "Session logged",
      201
    );
  })
);
designRouter.patch(
  "/:kind/sessions/:number",
  validate({ params: numberParams, body: updateSessionBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(
      res,
      await service.updateSession(kind(req), num(req), req.body as UpdateSessionDto),
      "Updated"
    );
  })
);
designRouter.get(
  "/:kind/learnings",
  validate({ params: kindParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listLearnings(kind(req)), "Learnings");
  })
);
designRouter.post(
  "/:kind/learnings",
  validate({ params: kindParams, body: createLearningBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(
      res,
      await service.createLearning(kind(req), req.body as CreateLearningDto),
      "Learning added",
      201
    );
  })
);
designRouter.patch(
  "/:kind/learnings/:number",
  validate({ params: numberParams, body: updateLearningBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(
      res,
      await service.updateLearning(kind(req), num(req), req.body as UpdateLearningDto),
      "Updated"
    );
  })
);
designRouter.get(
  "/:kind/export.md",
  validate({ params: kindParams }),
  asyncHandler(async (req: Request, res: Response) => {
    res.type("text/markdown").send(await service.trackerMarkdown(kind(req)));
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Design (LLD / HLD)"];
const any = z.any();
const p = "/api/v1/design/{kind}";

registry.registerPath({
  method: "get",
  path: `${p}/stats`,
  tags,
  summary: "Tracker stats",
  request: { params: kindParams },
  responses: { 200: successResponse(any, "Stats") },
});
registry.registerPath({
  method: "get",
  path: `${p}/problems`,
  tags,
  summary: "The plan",
  request: { params: kindParams },
  responses: { 200: successResponse(any, "Plan") },
});
registry.registerPath({
  method: "patch",
  path: `${p}/problems/{number}`,
  tags,
  summary: "Update a plan item",
  request: { params: numberParams, body: jsonBody(updateProblemBody) },
  responses: { 200: successResponse(any, "Updated"), 400: errorResponse("Not in the plan") },
});
registry.registerPath({
  method: "get",
  path: `${p}/sessions`,
  tags,
  summary: "Session log",
  request: { params: kindParams },
  responses: { 200: successResponse(any, "Sessions") },
});
registry.registerPath({
  method: "post",
  path: `${p}/sessions`,
  tags,
  summary: "Log a session",
  request: { params: kindParams, body: jsonBody(createSessionBody) },
  responses: { 201: successResponse(any, "Logged") },
});
registry.registerPath({
  method: "patch",
  path: `${p}/sessions/{number}`,
  tags,
  summary: "Update a session",
  request: { params: numberParams, body: jsonBody(updateSessionBody) },
  responses: { 200: successResponse(any, "Updated"), 404: errorResponse("Not found") },
});
registry.registerPath({
  method: "get",
  path: `${p}/learnings`,
  tags,
  summary: "Recurring mistakes",
  request: { params: kindParams },
  responses: { 200: successResponse(any, "Learnings") },
});
registry.registerPath({
  method: "post",
  path: `${p}/learnings`,
  tags,
  summary: "Add a learning",
  request: { params: kindParams, body: jsonBody(createLearningBody) },
  responses: { 201: successResponse(any, "Added") },
});
registry.registerPath({
  method: "patch",
  path: `${p}/learnings/{number}`,
  tags,
  summary: "Update / mark repeated",
  request: { params: numberParams, body: jsonBody(updateLearningBody) },
  responses: { 200: successResponse(any, "Updated"), 404: errorResponse("Not found") },
});
registry.registerPath({
  method: "get",
  path: `${p}/export.md`,
  tags,
  summary: "Everything as markdown",
  request: { params: kindParams },
  responses: {
    200: { description: "Markdown", content: { "text/markdown": { schema: z.string() } } },
  },
});
