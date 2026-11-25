import express, { Router, type Request, type Response } from "express";
import { AppError } from "@server/middlewares/errorHandler";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./documents.service";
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
} from "./documents.schema";

export const documentsRouter = Router();

/**
 * Document Routes — mounted at /api/v1/documents
 *
 * GET   /kinds                 → kinds with labels and counts
 * GET   /lessons               → lessons table: columns, problems, solved or not
 * GET   /lessons/<date>.md     → one lesson's markdown (latest.md = newest; export.md?last=N = newest N in one file)
 * PUT   /lessons/<date>        → save a lesson from its markdown (Content-Type: text/markdown)
 * GET   /?kind=&q=&status=     → documents with their detail columns (no body)
 * GET   /by-source?path=       → the document imported from a repo path, with body
 * GET   /:id                   → one document with its body
 * POST  /                      → create (body stored in Document.content)
 * PATCH /:id                   → update title/date/body/detail columns
 * POST  /:id/read              → lesson only: mark read ({ readAt: date }) or unread ({ readAt: null })
 * POST  /:id/next-problems     → lesson only: once its current set is solved, add the next plan day's problems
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

// <date>.md, latest.md (the newest lesson) or export.md?last=7 (newest lessons in one file)
const lessonFile = /^(\d{4}-\d{2}-\d{2}|latest|export)\.md$/;
const lessonDate = /^\d{4}-\d{2}-\d{2}$/;

documentsRouter.get(
  "/lessons/:file",
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const ref = String(req.params.file).match(lessonFile)?.[1];
    if (!ref) throw new AppError("Use /lessons/<YYYY-MM-DD>.md, /lessons/latest.md or /lessons/export.md?last=N", 400);
    const last = Math.min(Math.max(Number(req.query.last) || 7, 1), 60);
    const body = ref === "export" ? await service.lessonsExport(last) : await service.lessonMarkdown(ref);
    res.type("text/markdown").send(body);
  })
);

documentsRouter.put(
  "/lessons/:date",
  express.text({ type: "text/markdown", limit: "1mb" }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const date = String(req.params.date);
    if (!lessonDate.test(date)) throw new AppError("Use PUT /lessons/<YYYY-MM-DD>", 400);
    if (typeof req.body !== "string" || !req.body.trim()) throw new AppError("Send the lesson as the body with Content-Type: text/markdown", 400);
    sendSuccess(res, await service.saveLesson(date, req.body), "Lesson saved");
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

documentsRouter.post(
  "/:id/next-problems",
  validate({ params: documentIdParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.pullNextDayProblems(String(req.params.id)), "Next day's problems added");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Documents"];
const any = z.any();

registry.registerPath({ method: "get", path: "/api/v1/documents/kinds", tags, summary: "Kinds with counts", responses: { 200: successResponse(any, "Kinds") } });
registry.registerPath({ method: "get", path: "/api/v1/documents/lessons", tags, summary: "Lessons table with problem status", responses: { 200: successResponse(any, "Lessons") } });
registry.registerPath({ method: "get", path: "/api/v1/documents/lessons/{file}", tags, summary: "A lesson's markdown: <date>.md, latest.md, or export.md?last=N", responses: { 200: { description: "text/markdown" }, 404: errorResponse("No lesson") } });
registry.registerPath({ method: "put", path: "/api/v1/documents/lessons/{date}", tags, summary: "Save a lesson from markdown (text/markdown body)", responses: { 200: successResponse(any, "Lesson"), 400: errorResponse("Bad date or empty body") } });
registry.registerPath({ method: "get", path: "/api/v1/documents", tags, summary: "List documents (no body)", request: { query: listDocumentsQuery }, responses: { 200: successResponse(any, "Documents") } });
registry.registerPath({ method: "get", path: "/api/v1/documents/by-source", tags, summary: "Document imported from a repo path", request: { query: bySourceQuery }, responses: { 200: successResponse(any, "Document"), 404: errorResponse("Not imported") } });
registry.registerPath({ method: "post", path: "/api/v1/documents/sync", tags, summary: "Import new/changed repo markdown", responses: { 200: successResponse(any, "Counts") } });
registry.registerPath({ method: "get", path: "/api/v1/documents/{id}", tags, summary: "One document with its body", request: { params: documentIdParams }, responses: { 200: successResponse(any, "Document"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "post", path: "/api/v1/documents", tags, summary: "Create a document", request: { body: jsonBody(createDocumentBody) }, responses: { 201: successResponse(any, "Created"), 400: errorResponse("Validation failed") } });
registry.registerPath({ method: "patch", path: "/api/v1/documents/{id}", tags, summary: "Update a document", request: { params: documentIdParams, body: jsonBody(updateDocumentBody) }, responses: { 200: successResponse(any, "Updated"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "post", path: "/api/v1/documents/{id}/read", tags, summary: "Mark a lesson read or unread", request: { params: documentIdParams, body: jsonBody(lessonReadBody) }, responses: { 200: successResponse(any, "Lesson"), 400: errorResponse("Not a lesson"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "post", path: "/api/v1/documents/{id}/next-problems", tags, summary: "Add the next plan day's DSA problems to a lesson once its current set is solved", request: { params: documentIdParams }, responses: { 200: successResponse(any, "Lesson row"), 400: errorResponse("Not a lesson"), 409: errorResponse("Current set not solved yet, or nothing left") } });
