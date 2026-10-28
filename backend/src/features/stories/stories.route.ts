import { Router, type Request, type Response } from "express";
import { z } from "@/lib/zod.js";
import { asyncHandler } from "@/middlewares/asyncHandler.js";
import { validate } from "@/middlewares/validate.js";
import { sendSuccess } from "@/utils/response.js";
import { errorResponse, jsonBody, registry, successResponse } from "@/docs/openapi.js";
import * as service from "./stories.service.js";
import {
  appendBody,
  createIdeaBody,
  createStoryBody,
  ideaIdParams,
  listStoriesQuery,
  nextRepeatQuery,
  shownBody,
  storyNumberParams,
  updateStoryBody,
  writeUpBody,
  type CreateStoryDto,
  type UpdateStoryDto,
  type WriteUpDto,
} from "./stories.schema.js";

export const storiesRouter = Router();

/**
 * Story Routes — mounted at /api/v1/stories (daily system design stories)
 *
 * GET    /?status=skipped|written     → the log, by number
 * GET    /next-repeat?exclude=3,4     → the oldest ⏳ skipped story to repeat (null = pick a new topic)
 * POST   /                            → a new story (number = next, shown 1, ⏳ skipped)
 * GET    /:number                     → one story with its body
 * PATCH  /:number                     → title, category, takeaway, body
 * POST   /:number/shown               → presented again: +1 shown
 * POST   /:number/write-up            → the student's own words: status → written
 * POST   /:number/append              → add a section (e.g. follow-up answers)
 * GET    /ideas, POST /ideas, DELETE /ideas/:id → the backlog of future topics
 * GET    /export.md                   → log + backlog as markdown, for read-only agents
 */

const num = (req: Request) => Number(req.params.number);

storiesRouter.get(
  "/",
  validate({ query: listStoriesQuery }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { status } = req.query as { status?: "skipped" | "written" };
    sendSuccess(res, await service.listStories(status), "Stories");
  })
);
storiesRouter.get(
  "/next-repeat",
  validate({ query: nextRepeatQuery }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const exclude = String(req.query.exclude ?? "")
      .split(",")
      .filter(Boolean)
      .map(Number);
    sendSuccess(res, await service.nextRepeat(exclude), "Next story to repeat");
  })
);
storiesRouter.get(
  "/ideas",
  asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listIdeas(), "Backlog");
  })
);
storiesRouter.post(
  "/ideas",
  validate({ body: createIdeaBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.createIdea((req.body as { topic: string }).topic), "Idea added", 201);
  })
);
storiesRouter.delete(
  "/ideas/:id",
  validate({ params: ideaIdParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    await service.deleteIdea(Number(req.params.id));
    sendSuccess(res, null, "Idea removed");
  })
);
storiesRouter.get(
  "/export.md",
  asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    res.type("text/markdown").send(await service.logMarkdown());
  })
);
storiesRouter.post(
  "/",
  validate({ body: createStoryBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.createStory(req.body as CreateStoryDto), "Story created", 201);
  })
);
storiesRouter.get(
  "/:number",
  validate({ params: storyNumberParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.getStory(num(req)), "Story");
  })
);
storiesRouter.patch(
  "/:number",
  validate({ params: storyNumberParams, body: updateStoryBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.updateStory(num(req), req.body as UpdateStoryDto), "Story updated");
  })
);
storiesRouter.post(
  "/:number/shown",
  validate({ params: storyNumberParams, body: shownBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.markShown(num(req), (req.body as { date: string }).date), "Shown +1");
  })
);
storiesRouter.post(
  "/:number/write-up",
  validate({ params: storyNumberParams, body: writeUpBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.addWriteUp(num(req), req.body as WriteUpDto), "Write-up saved");
  })
);
storiesRouter.post(
  "/:number/append",
  validate({ params: storyNumberParams, body: appendBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.appendToStory(num(req), (req.body as { markdown: string }).markdown), "Appended");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Stories"];
const any = z.any();
const p = "/api/v1/stories";

registry.registerPath({ method: "get", path: p, tags, summary: "The story log", request: { query: listStoriesQuery }, responses: { 200: successResponse(any, "Stories") } });
registry.registerPath({ method: "get", path: `${p}/next-repeat`, tags, summary: "Oldest skipped story to repeat", request: { query: nextRepeatQuery }, responses: { 200: successResponse(any, "Story or null") } });
registry.registerPath({ method: "post", path: p, tags, summary: "New story", request: { body: jsonBody(createStoryBody) }, responses: { 201: successResponse(any, "Created") } });
registry.registerPath({ method: "get", path: `${p}/{number}`, tags, summary: "One story with body", request: { params: storyNumberParams }, responses: { 200: successResponse(any, "Story"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "patch", path: `${p}/{number}`, tags, summary: "Update a story", request: { params: storyNumberParams, body: jsonBody(updateStoryBody) }, responses: { 200: successResponse(any, "Updated") } });
registry.registerPath({ method: "post", path: `${p}/{number}/shown`, tags, summary: "Presented again (+1 shown)", request: { params: storyNumberParams, body: jsonBody(shownBody) }, responses: { 200: successResponse(any, "Updated") } });
registry.registerPath({ method: "post", path: `${p}/{number}/write-up`, tags, summary: "Save the student's write-up (→ written)", request: { params: storyNumberParams, body: jsonBody(writeUpBody) }, responses: { 200: successResponse(any, "Saved") } });
registry.registerPath({ method: "post", path: `${p}/{number}/append`, tags, summary: "Append a section", request: { params: storyNumberParams, body: jsonBody(appendBody) }, responses: { 200: successResponse(any, "Appended") } });
registry.registerPath({ method: "get", path: `${p}/ideas`, tags, summary: "Backlog", responses: { 200: successResponse(any, "Ideas") } });
registry.registerPath({ method: "post", path: `${p}/ideas`, tags, summary: "Add a backlog idea", request: { body: jsonBody(createIdeaBody) }, responses: { 201: successResponse(any, "Added") } });
registry.registerPath({ method: "delete", path: `${p}/ideas/{id}`, tags, summary: "Remove a backlog idea", request: { params: ideaIdParams }, responses: { 200: successResponse(any, "Removed") } });
registry.registerPath({ method: "get", path: `${p}/export.md`, tags, summary: "Log + backlog as markdown", responses: { 200: { description: "Markdown", content: { "text/markdown": { schema: z.string() } } } } });
