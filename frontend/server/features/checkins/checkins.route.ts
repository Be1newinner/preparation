import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { prisma } from "@server/lib/db";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { AppError } from "@server/middlewares/errorHandler";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";

export const checkInsRouter = Router();

/**
 * Check-in Routes — mounted at /api/v1/check-ins (one evening check-in per lesson)
 *
 * GET /?from=&to=   → check-ins with tasks and quiz answers, newest first
 * GET /:date        → the check-in for that day's lesson
 * PUT /:date        → create or replace it (tasks and answers replace the old lists)
 */

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const dateParams = z.object({ date });
const rangeQuery = z.object({ from: date.optional(), to: date.optional() });
const score = z.number().int().min(1).max(5).nullable().optional();

const checkInBody = z
  .object({
    energy: score,
    load: z.enum(["too much", "about right", "too little"]).nullable().optional(),
    confidenceDsa: score,
    confidenceSd1: score,
    confidenceSd2: score,
    confidenceMain: score,
    confidenceLld: score,
    confused: z.string().nullable().optional(),
    remembered: z.string().nullable().optional(),
    tomorrow: z.string().nullable().optional(),
    quizScore: z.string().nullable().optional(),
    tasks: z
      .array(
        z.object({
          task: z.string().min(1),
          status: z.enum(["done", "partly", "skipped"]),
          note: z.string().nullable().optional(),
        })
      )
      .default([]),
    answers: z
      .array(
        z.object({
          question: z.string().min(1),
          grade: z.enum(["correct", "partial", "missed"]),
          cardCode: z.string().regex(/^Q\d+$/).nullable().optional(),
          note: z.string().nullable().optional(),
        })
      )
      .default([]),
  })
  .openapi("CheckIn");

type CheckInDto = z.infer<typeof checkInBody>;

const BLANK = {
  energy: null,
  load: null,
  confidenceDsa: null,
  confidenceSd1: null,
  confidenceSd2: null,
  confidenceMain: null,
  confidenceLld: null,
  confused: null,
  remembered: null,
  tomorrow: null,
  quizScore: null,
};

const include = {
  tasks: { orderBy: { id: "asc" as const } },
  answers: { orderBy: { position: "asc" as const } },
  lesson: { select: { number: true, document: { select: { date: true, title: true } } } },
};

async function lessonIdFor(day: string): Promise<string> {
  const doc = await prisma.document.findFirst({ where: { kind: "lesson", date: day }, select: { id: true } });
  if (!doc) throw new AppError(`No lesson for ${day}`, 404);
  return doc.id;
}

checkInsRouter.get(
  "/",
  validate({ query: rangeQuery }),
  asyncHandler(async (req: Request, res: Response) => {
    const { from, to } = req.query as { from?: string; to?: string };
    const rows = await prisma.checkIn.findMany({
      where: { lesson: { document: { date: { gte: from, lte: to } } } },
      include,
    });
    rows.sort((a, b) => (b.lesson.document.date ?? "").localeCompare(a.lesson.document.date ?? ""));
    sendSuccess(res, rows, "Check-ins retrieved");
  })
);

checkInsRouter.get(
  "/:date",
  validate({ params: dateParams }),
  asyncHandler(async (req: Request, res: Response) => {
    const lessonId = await lessonIdFor(String(req.params.date));
    const row = await prisma.checkIn.findUnique({ where: { lessonId }, include });
    if (!row) throw new AppError(`No check-in for ${req.params.date} yet`, 404);
    sendSuccess(res, row, "Check-in retrieved");
  })
);

checkInsRouter.put(
  "/:date",
  validate({ params: dateParams, body: checkInBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const lessonId = await lessonIdFor(String(req.params.date));
    const { tasks, answers, ...sent } = req.body as CheckInDto;
    // PUT replaces: a field left out is cleared, not kept from the last save
    const fields = { ...BLANK, ...sent };
    await prisma.$transaction([
      prisma.checkIn.upsert({ where: { lessonId }, create: { lessonId, ...fields }, update: fields }),
      prisma.checkInTask.deleteMany({ where: { checkInId: lessonId } }),
      prisma.quizAnswer.deleteMany({ where: { checkInId: lessonId } }),
      prisma.checkInTask.createMany({ data: tasks.map((t) => ({ ...t, checkInId: lessonId })) }),
      prisma.quizAnswer.createMany({ data: answers.map((a, position) => ({ ...a, position, checkInId: lessonId })) }),
    ]);
    sendSuccess(res, await prisma.checkIn.findUnique({ where: { lessonId }, include }), "Check-in saved");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Check-ins"];
const any = z.any();

registry.registerPath({ method: "get", path: "/api/v1/check-ins", tags, summary: "Check-ins, newest first", request: { query: rangeQuery }, responses: { 200: successResponse(any, "Check-ins") } });
registry.registerPath({ method: "get", path: "/api/v1/check-ins/{date}", tags, summary: "One day's check-in", request: { params: dateParams }, responses: { 200: successResponse(any, "Check-in"), 404: errorResponse("No lesson or no check-in") } });
registry.registerPath({ method: "put", path: "/api/v1/check-ins/{date}", tags, summary: "Create or replace a check-in", request: { params: dateParams, body: jsonBody(checkInBody) }, responses: { 200: successResponse(any, "Saved"), 404: errorResponse("No lesson that day") } });
