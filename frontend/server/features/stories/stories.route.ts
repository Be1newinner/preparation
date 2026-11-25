import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./stories.service";
import * as hldCheck from "./hld-check.service";
import * as ownHld from "./own-hld.service";
import {
  appendBody,
  checkAnswerBody,
  checkSummaryQuery,
  checkTextBody,
  passBody,
  createIdeaBody,
  createStoryBody,
  ideaIdParams,
  listIdeasQuery,
  listStoriesQuery,
  ownHldBody,
  nextRepeatQuery,
  shownBody,
  storyNumberParams,
  updateStoryBody,
  writeUpBody,
  type CheckAnswerDto,
  type CreateStoryDto,
  type OwnHldDto,
  type PassDto,
  type StorySource,
  type StoryStatus,
  type StoryTrack,
  type UpdateStoryDto,
  type WriteUpDto,
} from "./stories.schema";

export const storiesRouter = Router();

/**
 * Story Routes — mounted at /api/v1/stories (daily system design stories)
 *
 * GET    /?status=skipped|written|passed&source=daily|own&track=hld|fsd → the log, by number (default: daily stories, both rounds)
 * POST   /own                         → bring your own HLD: similar-title check, review + corrections, first question
 * GET    /next-repeat?exclude=3,4&track=hld|fsd → the oldest story not passed yet, to repeat (null = pick a new topic)
 * POST   /                            → a new story (number = next, shown 1, ⏳ skipped)
 * GET    /:number                     → one story with its body
 * PATCH  /:number                     → title, category, takeaway, body
 * POST   /:number/shown               → presented again: +1 shown
 * POST   /:number/write-up            → the student's own words: status → written (not learnt yet)
 * GET    /:number/checks              → every graded HLD-check answer
 * POST   /:number/checks              → one question + the student's answer + Claude's grade
 * GET    /:number/checks/summary?date= → that day's check: latest grade per question, what blocks a pass
 * POST   /:number/pass                → Claude is satisfied: status → passed (refused while anything blocks)
 * GET    /:number/check               → the dashboard's HLD check for today (turns, waiting question, blockers)
 * POST   /:number/check/start         → Claude asks the next question
 * POST   /:number/check/write-up      → the write-up (verbatim) + Claude's feedback + the first question
 * POST   /:number/check/answer        → Claude grades the waiting question, then asks / passes / stops
 * POST   /:number/append              → add a section (e.g. follow-up answers)
 * GET    /ideas?track=, POST /ideas, DELETE /ideas/:id → the backlog of future topics
 * Every story belongs to one round: track hld (backend high-level design) or fsd (frontend system design).
 * GET    /export.md                   → log + backlog as markdown, for read-only agents
 */

const num = (req: Request) => Number(req.params.number);

storiesRouter.get(
  "/",
  validate({ query: listStoriesQuery }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { status, source, track } = req.query as { status?: StoryStatus; source?: StorySource; track?: StoryTrack };
    sendSuccess(res, await service.listStories(status, source, track), "Stories");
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
    sendSuccess(res, await service.nextRepeat(exclude, req.query.track as StoryTrack | undefined), "Next story to repeat");
  })
);
storiesRouter.get(
  "/ideas",
  validate({ query: listIdeasQuery }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listIdeas(req.query.track as StoryTrack | undefined), "Backlog");
  })
);
storiesRouter.post(
  "/ideas",
  validate({ body: createIdeaBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const { topic, track } = req.body as { topic: string; track?: StoryTrack };
    sendSuccess(res, await service.createIdea(topic, track), "Idea added", 201);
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
  "/own",
  validate({ body: ownHldBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await ownHld.submitOwnHld(req.body as OwnHldDto), "Own HLD reviewed");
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
storiesRouter.get(
  "/:number/checks",
  validate({ params: storyNumberParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listChecks(num(req)), "HLD check answers");
  })
);
storiesRouter.post(
  "/:number/checks",
  validate({ params: storyNumberParams, body: checkAnswerBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.addCheckAnswer(num(req), req.body as CheckAnswerDto), "Answer graded", 201);
  })
);
storiesRouter.get(
  "/:number/checks/summary",
  validate({ params: storyNumberParams, query: checkSummaryQuery }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.checkSummary(num(req), String(req.query.date)), "HLD check summary");
  })
);
storiesRouter.post(
  "/:number/pass",
  validate({ params: storyNumberParams, body: passBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.passCheck(num(req), req.body as PassDto), "HLD check passed");
  })
);
storiesRouter.get(
  "/:number/check",
  validate({ params: storyNumberParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await hldCheck.checkState(num(req)), "HLD check");
  })
);
storiesRouter.post(
  "/:number/check/start",
  validate({ params: storyNumberParams }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await hldCheck.startCheck(num(req)), "Next question");
  })
);
storiesRouter.post(
  "/:number/check/write-up",
  validate({ params: storyNumberParams, body: checkTextBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await hldCheck.submitWriteUp(num(req), (req.body as { text: string }).text), "Write-up saved");
  })
);
storiesRouter.post(
  "/:number/check/answer",
  validate({ params: storyNumberParams, body: checkTextBody }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await hldCheck.submitAnswer(num(req), (req.body as { text: string }).text), "Answer graded");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Stories"];
const any = z.any();
const p = "/api/v1/stories";

registry.registerPath({ method: "get", path: p, tags, summary: "The story log", request: { query: listStoriesQuery }, responses: { 200: successResponse(any, "Stories") } });
registry.registerPath({ method: "get", path: `${p}/next-repeat`, tags, summary: "Oldest skipped story to repeat", request: { query: nextRepeatQuery }, responses: { 200: successResponse(any, "Story or null") } });
registry.registerPath({ method: "post", path: `${p}/own`, tags, summary: "Own HLD: similar titles, review, corrected markdown, first question", request: { body: jsonBody(ownHldBody) }, responses: { 200: successResponse(any, "Similar titles, or the new story number"), 502: errorResponse("Claude unreachable") } });
registry.registerPath({ method: "post", path: p, tags, summary: "New story", request: { body: jsonBody(createStoryBody) }, responses: { 201: successResponse(any, "Created") } });
registry.registerPath({ method: "get", path: `${p}/{number}`, tags, summary: "One story with body", request: { params: storyNumberParams }, responses: { 200: successResponse(any, "Story"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "patch", path: `${p}/{number}`, tags, summary: "Update a story", request: { params: storyNumberParams, body: jsonBody(updateStoryBody) }, responses: { 200: successResponse(any, "Updated") } });
registry.registerPath({ method: "post", path: `${p}/{number}/shown`, tags, summary: "Presented again (+1 shown)", request: { params: storyNumberParams, body: jsonBody(shownBody) }, responses: { 200: successResponse(any, "Updated") } });
registry.registerPath({ method: "post", path: `${p}/{number}/write-up`, tags, summary: "Save the student's write-up (→ written)", request: { params: storyNumberParams, body: jsonBody(writeUpBody) }, responses: { 200: successResponse(any, "Saved") } });
registry.registerPath({ method: "post", path: `${p}/{number}/append`, tags, summary: "Append a section", request: { params: storyNumberParams, body: jsonBody(appendBody) }, responses: { 200: successResponse(any, "Appended") } });
registry.registerPath({ method: "get", path: `${p}/ideas`, tags, summary: "Backlog", request: { query: listIdeasQuery }, responses: { 200: successResponse(any, "Ideas") } });
registry.registerPath({ method: "post", path: `${p}/ideas`, tags, summary: "Add a backlog idea", request: { body: jsonBody(createIdeaBody) }, responses: { 201: successResponse(any, "Added") } });
registry.registerPath({ method: "delete", path: `${p}/ideas/{id}`, tags, summary: "Remove a backlog idea", request: { params: ideaIdParams }, responses: { 200: successResponse(any, "Removed") } });
registry.registerPath({ method: "get", path: `${p}/export.md`, tags, summary: "Log + backlog as markdown", responses: { 200: { description: "Markdown", content: { "text/markdown": { schema: z.string() } } } } });
registry.registerPath({ method: "get", path: `${p}/{number}/checks`, tags, summary: "Graded HLD-check answers", request: { params: storyNumberParams }, responses: { 200: successResponse(any, "Answers") } });
registry.registerPath({ method: "post", path: `${p}/{number}/checks`, tags, summary: "Record one graded HLD-check answer", request: { params: storyNumberParams, body: jsonBody(checkAnswerBody) }, responses: { 201: successResponse(any, "Recorded"), 409: errorResponse("Already passed") } });
registry.registerPath({ method: "get", path: `${p}/{number}/checks/summary`, tags, summary: "A day's HLD check: latest grade per question, blockers", request: { params: storyNumberParams, query: checkSummaryQuery }, responses: { 200: successResponse(any, "Summary") } });
registry.registerPath({ method: "post", path: `${p}/{number}/pass`, tags, summary: "Mark the story learnt (only when every check answer is correct)", request: { params: storyNumberParams, body: jsonBody(passBody) }, responses: { 200: successResponse(any, "Passed"), 400: errorResponse("Something still blocks the pass") } });
registry.registerPath({ method: "get", path: `${p}/{number}/check`, tags, summary: "Today's HLD check (dashboard)", request: { params: storyNumberParams }, responses: { 200: successResponse(any, "State") } });
registry.registerPath({ method: "post", path: `${p}/{number}/check/start`, tags, summary: "Claude asks the next question", request: { params: storyNumberParams }, responses: { 200: successResponse(any, "State"), 502: errorResponse("Claude unreachable") } });
registry.registerPath({ method: "post", path: `${p}/{number}/check/write-up`, tags, summary: "Write-up + first question", request: { params: storyNumberParams, body: jsonBody(checkTextBody) }, responses: { 200: successResponse(any, "State") } });
registry.registerPath({ method: "post", path: `${p}/{number}/check/answer`, tags, summary: "Grade the answer, then ask / pass / stop", request: { params: storyNumberParams, body: jsonBody(checkTextBody) }, responses: { 200: successResponse(any, "State") } });
