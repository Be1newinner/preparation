import express, { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { AppError } from "@server/middlewares/errorHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./program.service";

export const programRouter = Router();

/**
 * Program Routes — mounted at /api/v1/program (was interviews/program/ and interviews/plan/)
 * A file is its path under interviews/: program/daily-lesson.md, plan/learner-profile.md, plan/weeks/week-03.md;
 * or under the repo: job-search/resume-checklist.md (the student's own, outside the team's zone).
 *
 * GET   /files?roots=                 → files with their current version (roots: program,plan by default; job-search)
 * GET   /paths.txt?roots=             → the paths, one per line (for run.sh: the team's zone only)
 * GET   /files/<path>                 → the file (text/markdown)
 * PUT   /files/<path>?author=         → replace the whole file (text/markdown) as a new version
 * PATCH /files/<path>                 → exact-text edits { edits: [{ old, new }], append?, author, note? }
 * GET   /versions/<path>              → its versions; ?v=<n> → that version's text
 * GET   /snapshot.json                → { at, versions: { path: n } } (run.sh, before the team runs)
 * POST  /restore                      → { versions, author?, note? }: put every file back to those versions
 */

const authorOf = z.string().regex(/^[a-z-]{2,20}$/).default("api");
const editBody = z
  .object({
    edits: z.array(z.object({ old: z.string().min(1), new: z.string() })).default([]),
    append: z.string().optional(),
    author: authorOf,
    note: z.string().max(500).optional(),
  })
  .refine((b) => b.edits.length > 0 || b.append, "Send at least one edit or an append")
  .openapi("ProgramEdit");
const restoreBody = z
  .object({
    versions: z.record(z.string(), z.number().int().nonnegative()),
    roots: z.array(z.enum(service.TEAM_ROOTS)).optional(), // the areas the snapshot covered (older ones: program, plan)
    author: authorOf,
    note: z.string().optional(),
  })
  .openapi("ProgramRestore");

const relOf = (req: Request) => service.checkPath([req.params.path].flat().join("/"));
const markdownBody = express.text({ type: ["text/markdown", "text/plain"], limit: "2mb" });

programRouter.get(
  "/files",
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.listFiles(service.parseRoots(req.query.roots)), "Program files");
  })
);
programRouter.get(
  "/paths.txt",
  asyncHandler(async (req: Request, res: Response) => {
    res.type("text/plain").send((await service.listFiles(service.parseRoots(req.query.roots))).map((f) => f.path).join("\n") + "\n");
  })
);
programRouter.get(
  "/files/*path",
  asyncHandler(async (req: Request, res: Response) => {
    res.type("text/markdown").send(await service.readFileText(relOf(req)));
  })
);
programRouter.put(
  "/files/*path",
  markdownBody,
  asyncHandler(async (req: Request, res: Response) => {
    if (typeof req.body !== "string" || !req.body.trim()) throw new AppError("Send the file as the body with Content-Type: text/markdown", 400);
    const author = authorOf.parse(req.query.author ?? undefined);
    sendSuccess(res, await service.writeFile(relOf(req), req.body, author, req.query.note ? String(req.query.note) : undefined), "Saved");
  })
);
programRouter.patch(
  "/files/*path",
  validate({ body: editBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof editBody>;
    // ?author= (set by the write scripts) wins over the body, so a job can't sign as someone else
    const author = req.query.author !== undefined ? authorOf.parse(req.query.author) : b.author;
    sendSuccess(res, await service.editFile(relOf(req), b.edits, b.append, author, b.note), "Edited");
  })
);
programRouter.get(
  "/versions/*path",
  asyncHandler(async (req: Request, res: Response) => {
    const rel = relOf(req);
    if (req.query.v !== undefined) {
      res.type("text/markdown").send(await service.versionText(rel, Number(req.query.v)));
      return;
    }
    sendSuccess(res, await service.listVersions(rel), "Versions");
  })
);
programRouter.get(
  "/snapshot.json",
  asyncHandler(async (_req: Request, res: Response) => {
    res.json(await service.snapshot()); // raw (no envelope): run.sh posts it back to /restore as is
  })
);
programRouter.post(
  "/restore",
  validate({ body: restoreBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const b = req.body as z.infer<typeof restoreBody>;
    sendSuccess(res, await service.restore(b.versions, b.author === "api" ? "restore" : b.author, b.note, b.roots), "Restored");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Program"];
const any = z.any();
const md = { 200: { description: "text/markdown" }, 404: errorResponse("Not found") };

registry.registerPath({ method: "get", path: "/api/v1/program/files", tags, summary: "Program files with versions", responses: { 200: successResponse(any, "Files") } });
registry.registerPath({ method: "get", path: "/api/v1/program/paths.txt", tags, summary: "Program file paths, one per line", responses: { 200: { description: "text/plain" } } });
registry.registerPath({ method: "get", path: "/api/v1/program/files/{path}", tags, summary: "One program file", responses: md });
registry.registerPath({ method: "put", path: "/api/v1/program/files/{path}", tags, summary: "Replace a program file (text/markdown; ?author=)", responses: { 200: successResponse(any, "Saved") } });
registry.registerPath({ method: "patch", path: "/api/v1/program/files/{path}", tags, summary: "Exact-text edits / append", request: { body: jsonBody(editBody) }, responses: { 200: successResponse(any, "Edited"), 409: errorResponse("An old text didn't occur exactly once") } });
registry.registerPath({ method: "get", path: "/api/v1/program/versions/{path}", tags, summary: "A file's versions (?v=n for one)", responses: { 200: successResponse(any, "Versions") } });
registry.registerPath({ method: "get", path: "/api/v1/program/snapshot.json", tags, summary: "Current version of every file", responses: { 200: { description: "{ at, versions }" } } });
registry.registerPath({ method: "post", path: "/api/v1/program/restore", tags, summary: "Restore files to snapshot versions", request: { body: jsonBody(restoreBody) }, responses: { 200: successResponse(any, "Restored") } });
