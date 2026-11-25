import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./review.service";
import * as practice from "./practice.service";
import {
  cardCodeParams,
  createCardBody,
  gradeAnswerBody,
  listCardsQuery,
  recordResultBody,
  stateBody,
  stateKeyParams,
  type CreateCardDto,
  type RecordResultDto,
  type UpdateCardDto,
  updateCardBody,
} from "./review.schema";

export const reviewRouter = Router();

/**
 * Review Routes — mounted at /api/v1/review (Leitner queue of recall cards)
 *
 * GET   /cards?due=&type=&includeRetired=  → cards, due first
 * POST  /cards                             → add a card (code defaults to the next Q number)
 * GET   /cards/:code                       → one card with its answer history
 * PATCH /cards/:code                       → edit cue/source/box/due/hold
 * POST  /cards/:code/results               → record ✅/🟡/❌: moves the box, sets next due
 * POST  /cards/:code/grade                 → Claude grades a typed answer, then records it like /results
 * GET   /practice                          → today's dashboard practice: graded count and daily goal
 * GET   /state/:key, PUT /state/:key       → markers like review.last-processed-check-in
 * GET   /export.md                         → the queue as markdown (old review-queue.md shape)
 */

const code = (req: Request) => String(req.params.code);

reviewRouter.get(
  "/cards",
  validate({ query: listCardsQuery }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.listCards(req.query as Record<string, string>), "Cards retrieved");
  })
);
reviewRouter.post(
  "/cards",
  validate({ body: createCardBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.createCard(req.body as CreateCardDto), "Card created", 201);
  })
);
reviewRouter.get(
  "/cards/:code",
  validate({ params: cardCodeParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.getCard(code(req)), "Card retrieved");
  })
);
reviewRouter.patch(
  "/cards/:code",
  validate({ params: cardCodeParams, body: updateCardBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.updateCard(code(req), req.body as UpdateCardDto), "Card updated");
  })
);
reviewRouter.post(
  "/cards/:code/results",
  validate({ params: cardCodeParams, body: recordResultBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.recordResult(code(req), req.body as RecordResultDto), "Result recorded", 201);
  })
);
reviewRouter.post(
  "/cards/:code/grade",
  validate({ params: cardCodeParams, body: gradeAnswerBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const { answer } = req.body as { answer: string };
    sendSuccess(res, await practice.gradeAnswer(code(req), answer), "Answer graded");
  })
);
reviewRouter.get(
  "/practice",
  asyncHandler(async (_req: Request, res: Response) => {
    sendSuccess(res, await practice.practiceToday(), "Practice progress");
  })
);
reviewRouter.get(
  "/state/:key",
  validate({ params: stateKeyParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.getState(String(req.params.key)), "State retrieved");
  })
);
reviewRouter.put(
  "/state/:key",
  validate({ params: stateKeyParams, body: stateBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const { value } = req.body as { value: string };
    sendSuccess(res, await service.setState(String(req.params.key), value), "State saved");
  })
);
reviewRouter.get(
  "/export.md",
  asyncHandler(async (_req: Request, res: Response) => {
    res.type("text/markdown").send(await service.queueMarkdown());
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Review queue"];
const any = z.any();

registry.registerPath({ method: "get", path: "/api/v1/review/cards", tags, summary: "List cards, due first", request: { query: listCardsQuery }, responses: { 200: successResponse(any, "Cards") } });
registry.registerPath({ method: "post", path: "/api/v1/review/cards", tags, summary: "Add a card", request: { body: jsonBody(createCardBody) }, responses: { 201: successResponse(any, "Created"), 409: errorResponse("Code taken") } });
registry.registerPath({ method: "get", path: "/api/v1/review/cards/{code}", tags, summary: "One card with history", request: { params: cardCodeParams }, responses: { 200: successResponse(any, "Card"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "patch", path: "/api/v1/review/cards/{code}", tags, summary: "Edit a card", request: { params: cardCodeParams, body: jsonBody(updateCardBody) }, responses: { 200: successResponse(any, "Updated"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "post", path: "/api/v1/review/cards/{code}/results", tags, summary: "Record ✅/🟡/❌ (moves the Leitner box)", request: { params: cardCodeParams, body: jsonBody(recordResultBody) }, responses: { 201: successResponse(any, "Recorded"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "get", path: "/api/v1/review/state/{key}", tags, summary: "Read a marker", request: { params: stateKeyParams }, responses: { 200: successResponse(any, "State"), 404: errorResponse("Not set") } });
registry.registerPath({ method: "put", path: "/api/v1/review/state/{key}", tags, summary: "Set a marker", request: { params: stateKeyParams, body: jsonBody(stateBody) }, responses: { 200: successResponse(any, "Saved") } });
registry.registerPath({ method: "get", path: "/api/v1/review/export.md", tags, summary: "Queue as markdown", responses: { 200: { description: "Markdown", content: { "text/markdown": { schema: z.string() } } } } });
registry.registerPath({ method: "post", path: "/api/v1/review/cards/{code}/grade", tags, summary: "Claude grades a typed answer and records it", request: { params: cardCodeParams, body: jsonBody(gradeAnswerBody) }, responses: { 200: successResponse(any, "Grade"), 404: errorResponse("Not found"), 502: errorResponse("Claude unavailable") } });
registry.registerPath({ method: "get", path: "/api/v1/review/practice", tags, summary: "Today's dashboard practice progress", responses: { 200: successResponse(any, "Progress") } });
