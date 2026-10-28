import { type Request, type Response } from "express";
import { asyncHandler } from "@/middlewares/asyncHandler.js";
import { sendSuccess } from "@/utils/response.js";
import * as dsaService from "./dsa.service.js";
import { learningsMarkdown, trackerMarkdown } from "./dsa.markdown.js";
import type {
  CreateAttemptDto,
  CreateLearningDto,
  CreateProblemDto,
  UpdateAttemptDto,
  UpdateLearningDto,
  UpdateProblemDto,
} from "./dsa.schema.js";

// Request bodies, params and queries are already validated by `validate()` in dsa.route.ts.

const ref = (req: Request) => String(req.params.ref);

export const getWeeks = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  sendSuccess(res, await dsaService.listWeeks(), "Weeks retrieved");
});

export const getPlan = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  sendSuccess(res, await dsaService.getPlan(), "Plan retrieved");
});

export const createWeek = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { week, title } = req.body as { week: number; title: string };
  sendSuccess(res, await dsaService.createWeek(week, title), "Week saved", 201);
});

export const getProblems = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const filter = req.query as { week?: number; status?: string };
  sendSuccess(res, await dsaService.listProblems(filter), "Problems retrieved");
});

export const getProblem = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  sendSuccess(res, await dsaService.getProblem(ref(req)), "Problem retrieved");
});

export const createProblem = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  sendSuccess(res, await dsaService.createProblem(req.body as CreateProblemDto), "Problem created", 201);
});

export const updateProblem = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const problem = await dsaService.updateProblem(ref(req), req.body as UpdateProblemDto);
  sendSuccess(res, problem, "Problem updated");
});

export const createAttempt = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const attempt = await dsaService.createAttempt(ref(req), req.body as CreateAttemptDto);
  sendSuccess(res, attempt, "Attempt logged", 201);
});

export const updateAttempt = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const attempt = await dsaService.updateAttempt(Number(req.params.id), req.body as UpdateAttemptDto);
  sendSuccess(res, attempt, "Attempt updated");
});

export const getStats = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  sendSuccess(res, await dsaService.getStats(), "Stats retrieved");
});

export const getDue = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const { date } = req.query as { date?: string };
  sendSuccess(res, await dsaService.getDue(date), "Due re-solves retrieved");
});

export const getLearnings = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  sendSuccess(res, await dsaService.listLearnings(), "Learnings retrieved");
});

export const getLearning = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  sendSuccess(res, await dsaService.getLearning(Number(req.params.number)), "Learning retrieved");
});

export const createLearning = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const learning = await dsaService.createLearning(req.body as CreateLearningDto);
  sendSuccess(res, learning, "Learning created", 201);
});

export const updateLearning = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const learning = await dsaService.updateLearning(Number(req.params.number), req.body as UpdateLearningDto);
  sendSuccess(res, learning, "Learning updated");
});

export const exportTracker = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  res.type("text/markdown").send(await trackerMarkdown());
});

export const exportLearnings = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  res.type("text/markdown").send(await learningsMarkdown());
});
