import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { registry, successResponse } from "@server/docs/openapi";
import * as service from "./scheduler.service";

export const schedulerRouter = Router();

/**
 * Scheduler Routes — mounted at /api/v1/scheduler (read live from systemd / crontab)
 *
 * GET /              → every timer or cron job that runs something in this repo: schedule, next/last run, recent log
 * GET /gate?date=    → may the nightly run build a new lesson for that date? (one class at a time per DSA / LLD / HLD)
 */

const gateQuery = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional() });

schedulerRouter.get(
  "/",
  asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await service.listSchedulers(), "Schedulers");
  })
);

schedulerRouter.get(
  "/gate",
  validate({ query: gateQuery }),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const date = (req.query.date as string | undefined) ?? new Date().toLocaleDateString("en-CA");
    sendSuccess(res, await service.lessonGate(date), "Lesson gate");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
registry.registerPath({
  method: "get",
  path: "/api/v1/scheduler",
  tags: ["Scheduler"],
  summary: "Timers and cron jobs set up for this repo",
  responses: { 200: successResponse(z.any(), "Schedulers") },
});
registry.registerPath({
  method: "get",
  path: "/api/v1/scheduler/gate",
  tags: ["Scheduler"],
  summary: "May the nightly run build a new lesson for this date (one class at a time)",
  request: { query: gateQuery },
  responses: { 200: successResponse(z.any(), "Lesson gate") },
});
