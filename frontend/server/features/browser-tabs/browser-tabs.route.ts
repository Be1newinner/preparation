import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { AppError } from "@server/middlewares/errorHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./browser-tabs.service";

export const browserTabsRouter = Router();

/**
 * Browser tab Routes — mounted at /api/v1/browser-tabs (Ask Lara + chrome-extension/; local only)
 *
 * POST /read       → { site } → the page in that tab, or why it couldn't be read
 * GET  /next       → extension: waits up to 20 s for a job; 204 = none, ask again
 * POST /jobs/:id   → extension: the page it read
 */
const readBody = z.object({ site: z.string().max(100).nullable() }).openapi("BrowserTabRead");
const jobParams = z.object({ id: z.string().uuid() });
const answerBody = z
  .object({
    error: z.enum(["not-open", "not-allowed", "unreadable"]).optional(),
    page: z
      .object({
        title: z.string().max(200),
        url: z.string().max(300),
        selection: z.string().max(2000),
        code: z.array(z.object({ language: z.string().max(30), text: z.string().max(20_000) })).max(3),
        text: z.string().max(20_000),
      })
      .optional(),
    front: z.boolean().optional(),
    tabs: z.array(z.object({ title: z.string().max(120), url: z.string().max(200) })).max(10),
  })
  .openapi("BrowserTabAnswer");

/** A website can't send this header here: the browser asks first (CORS), and only the app's origins are allowed. */
function fromExtension(req: Request, _res: Response, next: NextFunction) {
  next(req.get("X-Lara-Extension") ? undefined : new AppError("Only for the Lara Chrome extension", 403));
}

browserTabsRouter.post(
  "/read",
  validate({ body: readBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.readTab((req.body as z.infer<typeof readBody>).site), "Browser tab");
  })
);
browserTabsRouter.get(
  "/next",
  fromExtension,
  asyncHandler(async (_req: Request, res: Response) => {
    const gone = new AbortController();
    res.on("close", () => !res.writableFinished && gone.abort());
    const job = await service.nextJob(gone.signal);
    if (gone.signal.aborted) return;
    if (job) sendSuccess(res, job, "Read this tab");
    else res.status(204).end();
  })
);
browserTabsRouter.post(
  "/jobs/:id",
  fromExtension,
  validate({ params: jobParams, body: answerBody }),
  asyncHandler(async (req: Request, res: Response) => {
    service.finishJob(String(req.params.id), req.body as z.infer<typeof answerBody>);
    sendSuccess(res, null, "Thanks");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Browser tabs"];
const any = z.any();
registry.registerPath({ method: "post", path: "/api/v1/browser-tabs/read", tags, summary: "Read a Chrome tab through the Lara extension", request: { body: jsonBody(readBody) }, responses: { 200: successResponse(any, "Browser tab"), 503: errorResponse("Local app only") } });
registry.registerPath({ method: "get", path: "/api/v1/browser-tabs/next", tags, summary: "Extension: wait for a tab to read", responses: { 200: successResponse(any, "Read this tab"), 204: { description: "Nothing to read, ask again" }, 403: errorResponse("Not the extension") } });
registry.registerPath({ method: "post", path: "/api/v1/browser-tabs/jobs/{id}", tags, summary: "Extension: the page it read", request: { params: jobParams, body: jsonBody(answerBody) }, responses: { 200: successResponse(any, "Thanks"), 404: errorResponse("Nobody is waiting") } });
