import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, registry, successResponse } from "@server/docs/openapi";
import * as service from "./boards.service";

/** Excalidraw whiteboards for HLD / frontend SD diagrams (dashboard: HLD → Boards, Frontend SD → Boards). */
export const boardsRouter = Router();

const track = z.enum(["hld", "fsd"]);
const mode = z.enum(["free", "copy", "recall"]);
/** Excalidraw's own JSON: { elements, appState, files }. Stored as it comes. */
const scene = z.object({ elements: z.array(z.any()) }).passthrough();

const listQuery = z.object({
  track: track.optional(),
  sourceKey: z.string().trim().min(1).max(300).optional(),
});
const idParams = z.object({ id: z.string().trim().min(1).max(100) });
const createBody = z.object({
  title: z.string().trim().min(1).max(200),
  track: track.optional(),
  mode: mode.optional(),
  sourceKey: z.string().trim().max(300).nullish(),
  reference: z.string().max(50_000).nullish(),
  scene: scene.optional(),
});
const updateBody = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  track: track.optional(),
  mode: mode.optional(),
  scene: scene.optional(),
});

boardsRouter.get(
  "/",
  validate({ query: listQuery }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.list(req.query as z.infer<typeof listQuery>), "Boards");
  })
);

boardsRouter.get(
  "/:id",
  validate({ params: idParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.get(String(req.params.id)), "Board");
  })
);

boardsRouter.post(
  "/",
  validate({ body: createBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.create(req.body as z.infer<typeof createBody>), "Board created", 201);
  })
);

boardsRouter.patch(
  "/:id",
  validate({ params: idParams, body: updateBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.update(String(req.params.id), req.body as z.infer<typeof updateBody>), "Board saved");
  })
);

boardsRouter.delete(
  "/:id",
  validate({ params: idParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.remove(String(req.params.id)), "Board deleted");
  })
);

const tags = ["Boards"];
const any = z.any();
registry.registerPath({
  method: "get",
  path: "/api/v1/boards",
  tags,
  summary: "List whiteboards (without their scenes), newest first",
  request: { query: listQuery },
  responses: { 200: successResponse(any, "Boards") },
});
registry.registerPath({
  method: "get",
  path: "/api/v1/boards/{id}",
  tags,
  summary: "One whiteboard with its Excalidraw scene",
  request: { params: idParams },
  responses: { 200: successResponse(any, "Board"), 404: errorResponse("Not found") },
});
registry.registerPath({
  method: "post",
  path: "/api/v1/boards",
  tags,
  summary: "Create a whiteboard (blank, or from a Mermaid diagram: mode copy / recall)",
  request: { body: { content: { "application/json": { schema: createBody } } } },
  responses: { 201: successResponse(any, "Created"), 400: errorResponse("Validation failed") },
});
registry.registerPath({
  method: "patch",
  path: "/api/v1/boards/{id}",
  tags,
  summary: "Rename a whiteboard or save its scene",
  request: { params: idParams, body: { content: { "application/json": { schema: updateBody } } } },
  responses: { 200: successResponse(any, "Saved"), 404: errorResponse("Not found") },
});
registry.registerPath({
  method: "delete",
  path: "/api/v1/boards/{id}",
  tags,
  summary: "Delete a whiteboard",
  request: { params: idParams },
  responses: { 200: successResponse(any, "Deleted"), 404: errorResponse("Not found") },
});
