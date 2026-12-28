import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./concepts.service";
import { conceptParams, saveConceptBody, trackParams, type SaveConceptDto, type Track } from "./concepts.schema";

/**
 * Concept chapters — mounted at /api/v1/concepts   (track = dsa | lld | hld | fsd | python | node |
 *   databases | sql | postgresql | mongodb | redis)
 *
 * GET /:track        → the chapters in reading order, without bodies
 * GET /:track/:slug  → one chapter with its questions, and its neighbours
 * PUT /:track/:slug  → add or replace a chapter and its questions
 */
export const conceptsRouter = Router();

const track = (req: Request) => req.params.track as Track;

conceptsRouter.get(
  "/:track",
  validate({ params: trackParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.list(track(req)), "Concepts");
  })
);
conceptsRouter.get(
  "/:track/:slug",
  validate({ params: conceptParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.get(track(req), String(req.params.slug)), "Concept");
  })
);
conceptsRouter.put(
  "/:track/:slug",
  validate({ params: conceptParams, body: saveConceptBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.save(track(req), String(req.params.slug), req.body as SaveConceptDto), "Concept saved");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Concepts"];
const any = z.any();

registry.registerPath({
  method: "get",
  path: "/api/v1/concepts/{track}",
  tags,
  summary: "A track's concept chapters, without bodies",
  request: { params: trackParams },
  responses: { 200: successResponse(any, "Concepts") },
});
registry.registerPath({
  method: "get",
  path: "/api/v1/concepts/{track}/{slug}",
  tags,
  summary: "One chapter with its questions and answers",
  request: { params: conceptParams },
  responses: { 200: successResponse(any, "Concept"), 404: errorResponse("No such concept") },
});
registry.registerPath({
  method: "put",
  path: "/api/v1/concepts/{track}/{slug}",
  tags,
  summary: "Add or replace a chapter and its questions",
  request: { params: conceptParams, body: jsonBody(saveConceptBody) },
  responses: { 200: successResponse(any, "Saved"), 400: errorResponse("Invalid chapter") },
});
