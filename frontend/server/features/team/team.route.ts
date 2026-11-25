import express, { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { AppError } from "@server/middlewares/errorHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./team.service";
import {
  createDecisionBody,
  createNeedBody,
  dateParams,
  decisionParams,
  handledBody,
  idParams,
  inboxBody,
  rejectedBody,
  statusBody,
  updateDecisionBody,
  updateNeedBody,
  type CreateDecisionDto,
  type CreateNeedDto,
  type RejectedDto,
  type UpdateDecisionDto,
  type UpdateNeedDto,
} from "./team.schema";

export const teamRouter = Router();

/**
 * Team Routes — mounted at /api/v1/team (the nightly team's records; was interviews/team/)
 *
 * GET   /inbox                        → the student's messages, oldest first
 * POST  /inbox                        → the student writes to the team ({ text }; "VETO D<n>" undoes a decision)
 * POST  /inbox/:id/handled            → the team's "→ handled" note
 * GET   /decisions, POST, PATCH /:n   → D<n> rows (number defaults to the next one)
 * GET   /rejected, POST               → rejected proposals
 * GET   /needs, POST, PATCH /:id      → things only the student can do
 * GET   /meetings                     → meeting list; GET /meetings/<date>.md → one meeting's notes
 * PUT   /meetings/:date               → save a meeting (text/markdown); POST /meetings/:date/append adds a section
 * GET   /docs/<memory|notes|readme>.md, PUT /docs/<memory|notes>   → the team's memory and decision notes
 * GET   /changes, GET /changes/<date>.diff, PUT /changes/:date     → nightly program diffs (run.sh writes)
 * GET   /status, PUT /status          → is the team running now (run.sh sets it; /day-review waits)
 * GET   /export/<team|decisions|inbox|needs>.md                    → markdown views for agents
 */

const markdownBody = express.text({ type: ["text/markdown", "text/plain"], limit: "5mb" });
const textOf = (req: Request) => {
  if (typeof req.body !== "string" || !req.body.trim()) throw new AppError("Send the text as the body with Content-Type: text/markdown", 400);
  return req.body;
};
const fileRef = (file: string, ext: string, allowed: RegExp) => {
  const ref = file.endsWith(ext) ? file.slice(0, -ext.length) : "";
  if (!allowed.test(ref)) throw new AppError(`Not found: ${file}`, 404);
  return ref;
};
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

// ── Inbox ──
teamRouter.get("/inbox", asyncHandler(async (_req, res) => void sendSuccess(res, await service.listInbox(), "Inbox")));
teamRouter.post(
  "/inbox",
  validate({ body: inboxBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const { text, date } = req.body as { text: string; date?: string };
    sendSuccess(res, await service.addInbox(text, date), "Sent to the team", 201);
  })
);
teamRouter.post(
  "/inbox/:id/handled",
  validate({ params: idParams, body: handledBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const { date, response } = req.body as { date: string; response: string };
    sendSuccess(res, await service.handleInbox(Number(req.params.id), date, response), "Marked handled");
  })
);

// ── Decisions and rejected proposals ──
teamRouter.get("/decisions", asyncHandler(async (_req, res) => void sendSuccess(res, await service.listDecisions(), "Decisions")));
teamRouter.post(
  "/decisions",
  validate({ body: createDecisionBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.createDecision(req.body as CreateDecisionDto), "Decision added", 201);
  })
);
teamRouter.patch(
  "/decisions/:number",
  validate({ params: decisionParams, body: updateDecisionBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.updateDecision(Number(req.params.number), req.body as UpdateDecisionDto), "Decision updated");
  })
);
teamRouter.get("/rejected", asyncHandler(async (_req, res) => void sendSuccess(res, await service.listRejected(), "Rejected proposals")));
teamRouter.post(
  "/rejected",
  validate({ body: rejectedBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.addRejected(req.body as RejectedDto), "Rejected proposal recorded", 201);
  })
);

// ── Needs you ──
teamRouter.get("/needs", asyncHandler(async (_req, res) => void sendSuccess(res, await service.listNeeds(), "Needs you")));
teamRouter.post(
  "/needs",
  validate({ body: createNeedBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.addNeed(req.body as CreateNeedDto), "Added", 201);
  })
);
teamRouter.patch(
  "/needs/:id",
  validate({ params: idParams, body: updateNeedBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.updateNeed(Number(req.params.id), req.body as UpdateNeedDto), "Updated");
  })
);

// ── Meetings ──
teamRouter.get("/meetings", asyncHandler(async (_req, res) => void sendSuccess(res, await service.listMeetings(), "Meetings")));
teamRouter.get(
  "/meetings/:file",
  asyncHandler(async (req: Request, res: Response) => {
    res.type("text/markdown").send(await service.meetingMarkdown(fileRef(String(req.params.file), ".md", isoDate)));
  })
);
teamRouter.put(
  "/meetings/:date",
  validate({ params: dateParams }),
  markdownBody,
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.saveMeeting(String(req.params.date), textOf(req)), "Meeting saved");
  })
);
teamRouter.post(
  "/meetings/:date/append",
  validate({ params: dateParams }),
  markdownBody,
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.appendMeeting(String(req.params.date), textOf(req)), "Meeting appended");
  })
);

// ── Memory, decision notes, README ──
teamRouter.get(
  "/docs/:file",
  asyncHandler(async (req: Request, res: Response) => {
    const name = fileRef(String(req.params.file), ".md", /^(memory|notes|readme)$/) as service.TeamDoc;
    res.type("text/markdown").send(await service.teamDocMarkdown(name));
  })
);
teamRouter.put(
  "/docs/:name",
  markdownBody,
  asyncHandler(async (req: Request, res: Response) => {
    const name = String(req.params.name);
    if (name !== "memory" && name !== "notes") throw new AppError("Only memory and notes can be written", 400);
    sendSuccess(res, await service.saveTeamDoc(name, textOf(req)), "Saved");
  })
);

// ── Nightly diffs and the running flag (run.sh) ──
teamRouter.get("/changes", asyncHandler(async (_req, res) => void sendSuccess(res, await service.listChanges(), "Nightly diffs")));
teamRouter.get(
  "/changes/:file",
  asyncHandler(async (req: Request, res: Response) => {
    res.type("text/plain").send(await service.changeDiff(fileRef(String(req.params.file), ".diff", isoDate)));
  })
);
teamRouter.put(
  "/changes/:date",
  validate({ params: dateParams }),
  markdownBody,
  asyncHandler(async (req: Request, res: Response) => {
    const row = await service.saveChange(String(req.params.date), textOf(req));
    sendSuccess(res, { date: row.date, bytes: row.diff.length }, "Diff saved");
  })
);
teamRouter.get("/status", asyncHandler(async (_req, res) => void sendSuccess(res, await service.teamStatus(), "Team status")));
teamRouter.put(
  "/status",
  validate({ body: statusBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.setTeamStatus((req.body as { running: boolean }).running), "Team status saved");
  })
);

// ── Markdown views ──
const views = {
  team: service.teamExport,
  decisions: service.decisionsMarkdown,
  inbox: service.inboxMarkdown,
  needs: service.needsMarkdown,
};
teamRouter.get(
  "/export/:file",
  asyncHandler(async (req: Request, res: Response) => {
    const name = fileRef(String(req.params.file), ".md", /^(team|decisions|inbox|needs)$/) as keyof typeof views;
    res.type("text/markdown").send(await views[name]());
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Team"];
const any = z.any();
const md = { 200: { description: "text/markdown" }, 404: errorResponse("Not found") };

registry.registerPath({ method: "get", path: "/api/v1/team/inbox", tags, summary: "The student's messages", responses: { 200: successResponse(any, "Inbox") } });
registry.registerPath({ method: "post", path: "/api/v1/team/inbox", tags, summary: "Write to the team", request: { body: jsonBody(inboxBody) }, responses: { 201: successResponse(any, "Item") } });
registry.registerPath({ method: "post", path: "/api/v1/team/inbox/{id}/handled", tags, summary: "Mark an inbox item handled", request: { params: idParams, body: jsonBody(handledBody) }, responses: { 200: successResponse(any, "Item"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "get", path: "/api/v1/team/decisions", tags, summary: "Decisions D<n>", responses: { 200: successResponse(any, "Decisions") } });
registry.registerPath({ method: "post", path: "/api/v1/team/decisions", tags, summary: "Add a decision (next D<n>)", request: { body: jsonBody(createDecisionBody) }, responses: { 201: successResponse(any, "Decision") } });
registry.registerPath({ method: "patch", path: "/api/v1/team/decisions/{number}", tags, summary: "Update a decision (verdict, check date)", request: { params: decisionParams, body: jsonBody(updateDecisionBody) }, responses: { 200: successResponse(any, "Decision"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "get", path: "/api/v1/team/rejected", tags, summary: "Rejected proposals", responses: { 200: successResponse(any, "Rejected") } });
registry.registerPath({ method: "post", path: "/api/v1/team/rejected", tags, summary: "Record a rejected proposal", request: { body: jsonBody(rejectedBody) }, responses: { 201: successResponse(any, "Rejected") } });
registry.registerPath({ method: "get", path: "/api/v1/team/needs", tags, summary: "Needs-you items", responses: { 200: successResponse(any, "Needs") } });
registry.registerPath({ method: "post", path: "/api/v1/team/needs", tags, summary: "Add a needs-you item", request: { body: jsonBody(createNeedBody) }, responses: { 201: successResponse(any, "Need") } });
registry.registerPath({ method: "patch", path: "/api/v1/team/needs/{id}", tags, summary: "Update a needs-you item", request: { params: idParams, body: jsonBody(updateNeedBody) }, responses: { 200: successResponse(any, "Need") } });
registry.registerPath({ method: "get", path: "/api/v1/team/meetings", tags, summary: "Meeting list", responses: { 200: successResponse(any, "Meetings") } });
registry.registerPath({ method: "get", path: "/api/v1/team/meetings/{file}", tags, summary: "One meeting's notes (<date>.md)", responses: md });
registry.registerPath({ method: "put", path: "/api/v1/team/meetings/{date}", tags, summary: "Save meeting notes (text/markdown)", responses: { 200: successResponse(any, "Meeting") } });
registry.registerPath({ method: "post", path: "/api/v1/team/meetings/{date}/append", tags, summary: "Append a section to meeting notes", responses: { 200: successResponse(any, "Meeting") } });
registry.registerPath({ method: "get", path: "/api/v1/team/docs/{file}", tags, summary: "memory.md, notes.md or readme.md", responses: md });
registry.registerPath({ method: "put", path: "/api/v1/team/docs/{name}", tags, summary: "Replace the team memory or decision notes (text/markdown)", responses: { 200: successResponse(any, "Doc") } });
registry.registerPath({ method: "get", path: "/api/v1/team/changes", tags, summary: "Nightly diffs", responses: { 200: successResponse(any, "Diffs") } });
registry.registerPath({ method: "get", path: "/api/v1/team/changes/{file}", tags, summary: "One night's diff (<date>.diff)", responses: { 200: { description: "text/plain" }, 404: errorResponse("Not found") } });
registry.registerPath({ method: "put", path: "/api/v1/team/changes/{date}", tags, summary: "Save a night's diff (run.sh)", responses: { 200: successResponse(any, "Saved") } });
registry.registerPath({ method: "get", path: "/api/v1/team/status", tags, summary: "Is the team running", responses: { 200: successResponse(any, "Status") } });
registry.registerPath({ method: "put", path: "/api/v1/team/status", tags, summary: "Set the running flag (run.sh)", request: { body: jsonBody(statusBody) }, responses: { 200: successResponse(any, "Status") } });
registry.registerPath({ method: "get", path: "/api/v1/team/export/{file}", tags, summary: "team.md, decisions.md, inbox.md or needs.md", responses: md });
