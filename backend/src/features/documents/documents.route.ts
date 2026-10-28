import { Router, type Request, type Response } from "express";
import { z } from "@/lib/zod.js";
import { asyncHandler } from "@/middlewares/asyncHandler.js";
import { validate } from "@/middlewares/validate.js";
import { sendSuccess } from "@/utils/response.js";
import { errorResponse, jsonBody, registry, successResponse } from "@/docs/openapi.js";
import * as service from "./documents.service.js";
import {
  bySourceQuery,
  createDocumentBody,
  documentIdParams,
  lessonReadBody,
  listDocumentsQuery,
  updateDocumentBody,
  type CreateDocumentDto,
  type ListDocumentsQuery,
  type UpdateDocumentDto,
} from "./documents.schema.js";

export const documentsRouter = Router();

/**
 * Document Routes — mounted at /api/v1/documents
 *
 * GET   /kinds                 → kinds with labels and counts
 * GET   /lessons               → lessons table: columns, problems, solved or not
 * GET   /?kind=&q=&status=     → documents with their detail columns (no body)
 * GET   /by-source?path=       → the document imported from a repo path, with body
 * GET   /:id                   → one document with its body
 * POST  /                      → create (body is stored as db/jsons/<id>.<format>)
 * PATCH /:id                   → update title/date/body/detail columns
 * POST  /:id/read              → lesson only: mark read ({ readAt: date }) or unread ({ readAt: null })
 * POST  /sync                  → import new/changed markdown from the repo
 */

documentsRouter.get(
  "/kinds",
  asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listKinds(), "Kinds retrieved");
  })
);

documentsRouter.get(
  "/lessons",
  asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listLessons(), "Lessons retrieved");
  })
);

documentsRouter.get(
  "/",
  validate({ query: listDocumentsQuery }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listDocuments(req.query as ListDocumentsQuery), "Documents retrieved");
  })
);

documentsRouter.get(
  "/by-source",
  validate({ query: bySourceQuery }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.getBySource(String(req.query.path)), "Document retrieved");
  })
);

documentsRouter.post(
  "/sync",
  asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.syncFromRepo(), "Repo markdown synced");
  })
);

documentsRouter.get(
  "/:id",
  validate({ params: documentIdParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.getDocument(String(req.params.id)), "Document retrieved");
  })
);

documentsRouter.post(
  "/",
  validate({ body: createDocumentBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.createDocument(req.body as CreateDocumentDto), "Document created", 201);
  })
);

documentsRouter.patch(
  "/:id",
  validate({ params: documentIdParams, body: updateDocumentBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const doc = await service.updateDocument(String(req.params.id), req.body as UpdateDocumentDto);
    sendSuccess(res, doc, "Document updated");
  })
);

documentsRouter.post(
  "/:id/read",
  validate({ params: documentIdParams, body: lessonReadBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const lesson = await service.setLessonRead(String(req.params.id), req.body.readAt);
    sendSuccess(res, lesson, lesson.readAt ? "Lesson marked read" : "Lesson marked unread");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Documents"];
const any = z.any();

registry.registerPath({ method: "get", path: "/api/v1/documents/kinds", tags, summary: "Kinds with counts", responses: { 200: successResponse(any, "Kinds") } });
registry.registerPath({ method: "get", path: "/api/v1/documents/lessons", tags, summary: "Lessons table with problem status", responses: { 200: successResponse(any, "Lessons") } });
registry.registerPath({ method: "get", path: "/api/v1/documents", tags, summary: "List documents (no body)", request: { query: listDocumentsQuery }, responses: { 200: successResponse(any, "Documents") } });
registry.registerPath({ method: "get", path: "/api/v1/documents/by-source", tags, summary: "Document imported from a repo path", request: { query: bySourceQuery }, responses: { 200: successResponse(any, "Document"), 404: errorResponse("Not imported") } });
registry.registerPath({ method: "post", path: "/api/v1/documents/sync", tags, summary: "Import new/changed repo markdown", responses: { 200: successResponse(any, "Counts") } });
registry.registerPath({ method: "get", path: "/api/v1/documents/{id}", tags, summary: "One document with its body", request: { params: documentIdParams }, responses: { 200: successResponse(any, "Document"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "post", path: "/api/v1/documents", tags, summary: "Create a document", request: { body: jsonBody(createDocumentBody) }, responses: { 201: successResponse(any, "Created"), 400: errorResponse("Validation failed") } });
registry.registerPath({ method: "patch", path: "/api/v1/documents/{id}", tags, summary: "Update a document", request: { params: documentIdParams, body: jsonBody(updateDocumentBody) }, responses: { 200: successResponse(any, "Updated"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "post", path: "/api/v1/documents/{id}/read", tags, summary: "Mark a lesson read or unread", request: { params: documentIdParams, body: jsonBody(lessonReadBody) }, responses: { 200: successResponse(any, "Lesson"), 400: errorResponse("Not a lesson"), 404: errorResponse("Not found") } });
