import { Router } from "express";
import { z } from "@server/lib/zod";
import * as c from "./dsa.controller";
import {
  attemptIdParams,
  createAttemptBody,
  createLearningBody,
  createProblemBody,
  createWeekBody,
  dueQuery,
  learningParams,
  listProblemsQuery,
  problemRefParams,
  putSolutionBody,
  solutionShownBody,
  updateAttemptBody,
  updateLearningBody,
  updateProblemBody,
} from "./dsa.schema";
import { validate } from "@server/middlewares/validate";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";

export const dsaRouter = Router();

/**
 * DSA Routes — mounted at /api/v1/dsa (single user, localhost only: no auth)
 *
 * GET   /stats                     → solved counts, per-week/day progress, up next
 * GET   /due?date=YYYY-MM-DD       → re-solves due, in the student's order
 * GET   /weeks                     → weeks with their problems
 * GET   /plan                      → weeks with intro, day themes + focus notes, problems
 * POST  /weeks                     → create or rename a week
 * GET   /problems?week=&status=    → problems in plan order
 * POST  /problems                  → add a problem to a week
 * GET   /problems/:ref             → one problem with its attempts (:ref = LC number or id)
 * PATCH /problems/:ref             → update row / retention fields
 * GET   /problems/:ref/solution    → the approved SDE-2 solution (404 = none yet)
 * PUT   /problems/:ref/solution    → save / replace the approved solution
 * POST  /problems/:ref/solution/shown → the student asked for it: reveal it on the problem page
 * POST  /problems/:ref/attempts    → log a trial
 * PATCH /attempts/:id              → fix a logged trial
 * GET   /learnings                 → all learnings sections
 * POST  /learnings                 → add a new kind of mistake
 * GET   /learnings/:number         → one section
 * PATCH /learnings/:number         → edit, append an example, mark a repeat
 * GET   /export/tracker.md         → the tracker as markdown (old progress-tracker.md shape)
 * GET   /export/learnings.md       → learnings as markdown
 */

dsaRouter.get("/stats", c.getStats);
dsaRouter.get("/due", validate({ query: dueQuery }), c.getDue);
dsaRouter.get("/weeks", c.getWeeks);
dsaRouter.get("/plan", c.getPlan);
dsaRouter.post("/weeks", validate({ body: createWeekBody }), c.createWeek);
dsaRouter.get("/problems", validate({ query: listProblemsQuery }), c.getProblems);
dsaRouter.post("/problems", validate({ body: createProblemBody }), c.createProblem);
dsaRouter.get("/problems/:ref", validate({ params: problemRefParams }), c.getProblem);
dsaRouter.patch(
  "/problems/:ref",
  validate({ params: problemRefParams, body: updateProblemBody }),
  c.updateProblem
);
dsaRouter.get("/problems/:ref/solution", validate({ params: problemRefParams }), c.getSolution);
dsaRouter.put(
  "/problems/:ref/solution",
  validate({ params: problemRefParams, body: putSolutionBody }),
  c.putSolution
);
dsaRouter.post(
  "/problems/:ref/solution/shown",
  validate({ params: problemRefParams, body: solutionShownBody }),
  c.solutionShown
);
dsaRouter.post(
  "/problems/:ref/attempts",
  validate({ params: problemRefParams, body: createAttemptBody }),
  c.createAttempt
);
dsaRouter.patch(
  "/attempts/:id",
  validate({ params: attemptIdParams, body: updateAttemptBody }),
  c.updateAttempt
);
dsaRouter.get("/learnings", c.getLearnings);
dsaRouter.post("/learnings", validate({ body: createLearningBody }), c.createLearning);
dsaRouter.get("/learnings/:number", validate({ params: learningParams }), c.getLearning);
dsaRouter.patch(
  "/learnings/:number",
  validate({ params: learningParams, body: updateLearningBody }),
  c.updateLearning
);
dsaRouter.get("/export/tracker.md", c.exportTracker);
dsaRouter.get("/export/learnings.md", c.exportLearnings);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["DSA"];
const any = z.any();
const markdown = (description: string) => ({
  description,
  content: { "text/markdown": { schema: z.string() } },
});

registry.registerPath({ method: "get", path: "/api/v1/dsa/stats", tags, summary: "Progress summary", responses: { 200: successResponse(any, "Stats") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/due", tags, summary: "Re-solves due (fewest re-solves first, then oldest)", request: { query: dueQuery }, responses: { 200: successResponse(any, "Due problems") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/plan", tags, summary: "The plan: weeks, days, problems", responses: { 200: successResponse(any, "Plan") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/weeks", tags, summary: "Weeks with problems", responses: { 200: successResponse(any, "Weeks") } });
registry.registerPath({ method: "post", path: "/api/v1/dsa/weeks", tags, summary: "Create or rename a week", request: { body: jsonBody(createWeekBody) }, responses: { 201: successResponse(any, "Week saved") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/problems", tags, summary: "List problems", request: { query: listProblemsQuery }, responses: { 200: successResponse(any, "Problems") } });
registry.registerPath({ method: "post", path: "/api/v1/dsa/problems", tags, summary: "Add a problem", request: { body: jsonBody(createProblemBody) }, responses: { 201: successResponse(any, "Created"), 400: errorResponse("Validation failed or week missing") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/problems/{ref}", tags, summary: "Problem with attempts (ref = LC number or id)", request: { params: problemRefParams }, responses: { 200: successResponse(any, "Problem"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "patch", path: "/api/v1/dsa/problems/{ref}", tags, summary: "Update a problem", request: { params: problemRefParams, body: jsonBody(updateProblemBody) }, responses: { 200: successResponse(any, "Updated"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/problems/{ref}/solution", tags, summary: "The approved SDE-2 solution", request: { params: problemRefParams }, responses: { 200: successResponse(any, "Solution"), 404: errorResponse("No approved solution yet") } });
registry.registerPath({ method: "put", path: "/api/v1/dsa/problems/{ref}/solution", tags, summary: "Save / replace the approved solution", request: { params: problemRefParams, body: jsonBody(putSolutionBody) }, responses: { 200: successResponse(any, "Saved"), 404: errorResponse("Problem not found") } });
registry.registerPath({ method: "post", path: "/api/v1/dsa/problems/{ref}/solution/shown", tags, summary: "Mark the solution as shown to the student (the page reveals it)", request: { params: problemRefParams, body: jsonBody(solutionShownBody) }, responses: { 200: successResponse(any, "Marked"), 404: errorResponse("No solution") } });
registry.registerPath({ method: "post", path: "/api/v1/dsa/problems/{ref}/attempts", tags, summary: "Log a trial", request: { params: problemRefParams, body: jsonBody(createAttemptBody) }, responses: { 201: successResponse(any, "Logged"), 409: errorResponse("Trial number taken") } });
registry.registerPath({ method: "patch", path: "/api/v1/dsa/attempts/{id}", tags, summary: "Update a trial", request: { params: attemptIdParams, body: jsonBody(updateAttemptBody) }, responses: { 200: successResponse(any, "Updated"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/learnings", tags, summary: "All learnings", responses: { 200: successResponse(any, "Learnings") } });
registry.registerPath({ method: "post", path: "/api/v1/dsa/learnings", tags, summary: "Add a learning", request: { body: jsonBody(createLearningBody) }, responses: { 201: successResponse(any, "Created"), 409: errorResponse("Number taken") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/learnings/{number}", tags, summary: "One learning", request: { params: learningParams }, responses: { 200: successResponse(any, "Learning"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "patch", path: "/api/v1/dsa/learnings/{number}", tags, summary: "Edit / append / mark repeated", request: { params: learningParams, body: jsonBody(updateLearningBody) }, responses: { 200: successResponse(any, "Updated"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/export/tracker.md", tags, summary: "Tracker as markdown", responses: { 200: markdown("Tracker") } });
registry.registerPath({ method: "get", path: "/api/v1/dsa/export/learnings.md", tags, summary: "Learnings as markdown", responses: { 200: markdown("Learnings") } });
