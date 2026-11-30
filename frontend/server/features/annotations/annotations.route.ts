import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, registry, successResponse } from "@server/docs/openapi";
import * as service from "./annotations.service";

export const annotationsRouter = Router();

const listQuery = z.object({
  scopeKey: z.string().trim().min(1).max(300),
});

const idParams = z.object({
  id: z.string().trim().min(1).max(100),
});

annotationsRouter.get(
  "/",
  validate({ query: listQuery }),
  asyncHandler(async (req: Request, res: Response) => {
    const { scopeKey } = req.query as z.infer<typeof listQuery>;
    sendSuccess(res, await service.listByScope(scopeKey), "Annotations");
  })
);

annotationsRouter.delete(
  "/:id",
  validate({ params: idParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.deleteAnnotation(String(req.params.id)), "Annotation deleted");
  })
);

const tags = ["Annotations"];
const any = z.any();
registry.registerPath({
  method: "get",
  path: "/api/v1/annotations",
  tags,
  summary: "List saved page highlights and Q&A entries for a page",
  request: { query: listQuery },
  responses: { 200: successResponse(any, "Annotations") },
});
registry.registerPath({
  method: "delete",
  path: "/api/v1/annotations/{id}",
  tags,
  summary: "Delete a saved page highlight",
  request: { params: idParams },
  responses: { 200: successResponse(any, "Deleted"), 404: errorResponse("Not found") },
});
