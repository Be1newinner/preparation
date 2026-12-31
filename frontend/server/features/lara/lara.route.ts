import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { env } from "@server/config/env";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { AppError } from "@server/middlewares/errorHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./lara.service";

export const laraRouter = Router();

/**
 * Lara Routes — mounted at /api/v1/lara (local only)
 *
 * GET  /events?id=  → dashboard window: server-sent events `go` { href } and `refresh`
 * POST /page        → dashboard window: { id, path, title }, the page it shows
 * GET  /page        → Lara: { path, title } of the window in front, null = none open
 * POST /go          → Lara: { said } → { say }, null = not a request to open a page
 */
const eventsQuery = z.object({ id: z.string().min(1).max(60) });
const pageBody = z.object({ id: z.string().min(1).max(60), path: z.string().max(300).regex(/^\/(?!\/)/), title: z.string().max(200).nullable() }).openapi("LaraPage");
const goBody = z.object({ said: z.string().max(500) }).openapi("LaraGo");

laraRouter.use((_req, _res, next) => next(env.HOSTED ? new AppError("Lara works on your own machine only", 503) : undefined));
laraRouter.get("/events", validate({ query: eventsQuery }), (req: Request, res: Response) => {
  res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" });
  res.flushHeaders();
  res.write(": hello\n\n");
  const disconnect = service.connect(String(req.query.id), (e) => res.write(`data: ${JSON.stringify(e)}\n\n`));
  const beat = setInterval(() => res.write(": still here\n\n"), 25_000);
  res.on("close", () => {
    clearInterval(beat);
    disconnect();
  });
});
laraRouter.post("/page", validate({ body: pageBody }), (req: Request, res: Response) => {
  const { id, ...page } = req.body as z.infer<typeof pageBody>;
  service.reportPage(id, page);
  sendSuccess(res, null, "Page noted");
});
laraRouter.get("/page", (_req, res) => void sendSuccess(res, service.currentPage(), "Page in front"));
laraRouter.post(
  "/go",
  validate({ body: goBody }),
  asyncHandler(async (req: Request, res: Response) => void sendSuccess(res, await service.go((req.body as z.infer<typeof goBody>).said), "Opened"))
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Lara"];
const any = z.any();
registry.registerPath({ method: "get", path: "/api/v1/lara/events", tags, summary: "Dashboard window: what Lara asks it to do (server-sent events)", request: { query: eventsQuery }, responses: { 200: { description: "text/event-stream" } } });
registry.registerPath({ method: "post", path: "/api/v1/lara/page", tags, summary: "Dashboard window: the page it shows", request: { body: jsonBody(pageBody) }, responses: { 200: successResponse(any, "Page noted") } });
registry.registerPath({ method: "get", path: "/api/v1/lara/page", tags, summary: "The page of the window in front (null = none open)", responses: { 200: successResponse(any, "Page in front") } });
registry.registerPath({ method: "post", path: "/api/v1/lara/go", tags, summary: "Open the page that was asked for in words", request: { body: jsonBody(goBody) }, responses: { 200: successResponse(any, "Opened"), 503: errorResponse("Local app only") } });
