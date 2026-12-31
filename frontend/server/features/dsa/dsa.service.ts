import { prisma } from "@server/lib/db";
import { expectedDsaMinutes } from "@/lib/problem-time";
import { AppError } from "@server/middlewares/errorHandler";
import type { DsaProblem as DsaProblemFull } from "@server/generated/prisma/client";

/** A problem row as the list endpoints return it: without the (long) approved solution text. */
type DsaProblem = Omit<DsaProblemFull, "solutionMd">;
import type {
  CreateAttemptDto,
  CreateLearningDto,
  CreateProblemDto,
  UpdateAttemptDto,
  UpdateLearningDto,
  UpdateProblemDto,
} from "./dsa.schema";

/** Problems in the 12-week plan (interviews/plan). Extra warm-ups ("W" slots) don't count. */
export const PLAN_TOTAL = 166;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const todayIso = (): string => new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD

/** Plan order: week, day, then extra warm-ups before numbered slots (as in the tracker). */
export function planOrder(a: DsaProblem, b: DsaProblem): number {
  const slotKey = (s: string) => (/^\d+$/.test(s) ? Number(s) : -1);
  return a.week - b.week || a.day - b.day || slotKey(a.slot) - slotKey(b.slot);
}

/** "11" → the problem with LC number 11; anything else → the problem's id. */
async function findProblem(ref: string) {
  const where = /^\d+$/.test(ref) ? { lcNumber: Number(ref) } : { id: ref };
  const problem = await prisma.dsaProblem.findFirst({
    where,
    include: { attempts: { orderBy: { n: "asc" } } },
  });
  if (!problem) throw new AppError(`DSA problem "${ref}" not found`, 404);
  return problem;
}

/** Number of re-solve sessions so far (distinct "Re-solve …" session headers). */
function resolveCount(attempts: { session: string | null }[]): number {
  return new Set(attempts.map((a) => a.session).filter(Boolean)).size;
}

/**
 * When the next re-solve is due, following the retention ladder:
 * nextDue if it's a date; else the first re-solve date, unless a recall card replaces re-solves.
 */
export function effectiveDue(p: DsaProblem): string | null {
  if (p.status !== "Cleared") return null;
  if (p.nextDue) return DATE.test(p.nextDue) ? p.nextDue : null; // e.g. "Retired"
  if (p.recallCard) return null;
  return p.resolveDue;
}

// ─── Weeks & Problems ─────────────────────────────────────────────────────────

export async function listWeeks() {
  const weeks = await prisma.dsaWeek.findMany({
    orderBy: { week: "asc" },
    include: {
      problems: { omit: { solutionMd: true }, include: { _count: { select: { attempts: true } } } },
    },
  });
  return weeks.map((w) => ({ ...w, problems: w.problems.sort(planOrder) }));
}

/** The plan: each week with its intro, days (theme + focus) and problems in plan order. */
export async function getPlan() {
  const weeks = await prisma.dsaWeek.findMany({
    orderBy: { week: "asc" },
    include: { days: { orderBy: { day: "asc" } }, problems: { omit: { solutionMd: true } } },
  });
  return weeks.map(({ problems, ...w }) => ({ ...w, problems: problems.sort(planOrder) }));
}

export async function createWeek(week: number, title: string) {
  return prisma.dsaWeek.upsert({ where: { week }, create: { week, title }, update: { title } });
}

export async function listProblems(filter: { week?: number; status?: string }) {
  const problems = await prisma.dsaProblem.findMany({ where: filter, omit: { solutionMd: true } });
  return problems.sort(planOrder);
}

export const getProblem = findProblem;

export async function createProblem(dto: CreateProblemDto) {
  const week = await prisma.dsaWeek.findUnique({ where: { week: dto.week } });
  if (!week) throw new AppError(`Week ${dto.week} doesn't exist. Create it first (POST /dsa/weeks).`, 400);
  return prisma.dsaProblem.create({ data: { expectedMinutes: expectedDsaMinutes(dto.level), ...dto } });
}

export async function updateProblem(ref: string, dto: UpdateProblemDto) {
  const { id } = await findProblem(ref);
  const data = { ...dto };
  // A new approved solution is dated today unless a date is sent; clearing it clears the date.
  if (data.solutionMd && data.solutionDate === undefined) data.solutionDate = todayIso();
  if (data.solutionMd === null && data.solutionDate === undefined) data.solutionDate = null;
  return prisma.dsaProblem.update({ where: { id }, data });
}

/** The approved SDE-2 solution. 404 when none is stored yet (then Claude writes and saves one). */
export async function getSolution(ref: string) {
  const p = await findProblem(ref);
  if (!p.solutionMd) {
    throw new AppError(
      `No approved solution for "${ref}" yet. Write one at the SDE-2 bar and save it with PUT /dsa/problems/${ref}/solution.`,
      404
    );
  }
  return { lcNumber: p.lcNumber, title: p.title, solutionMd: p.solutionMd, solutionDate: p.solutionDate };
}

/** The student asked for the solution and Claude showed it: the problem page reveals it from now on. */
export async function markSolutionShown(ref: string, date?: string) {
  const p = await findProblem(ref);
  if (!p.solutionMd) throw new AppError(`No approved solution for "${ref}" to show`, 404);
  if (p.solutionShownAt) return { lcNumber: p.lcNumber, solutionShownAt: p.solutionShownAt };
  const updated = await prisma.dsaProblem.update({
    where: { id: p.id },
    data: { solutionShownAt: date ?? todayIso() },
  });
  return { lcNumber: updated.lcNumber, solutionShownAt: updated.solutionShownAt };
}

export async function setSolution(ref: string, solutionMd: string, date?: string) {
  const { id } = await findProblem(ref);
  const p = await prisma.dsaProblem.update({
    where: { id },
    data: { solutionMd, solutionDate: date ?? todayIso() },
  });
  return { lcNumber: p.lcNumber, title: p.title, solutionMd: p.solutionMd, solutionDate: p.solutionDate };
}

// ─── Attempts ─────────────────────────────────────────────────────────────────

export async function createAttempt(ref: string, dto: CreateAttemptDto) {
  const problem = await findProblem(ref);
  const n = dto.n ?? Math.max(0, ...problem.attempts.map((a) => a.n)) + 1;
  if (problem.attempts.some((a) => a.n === n)) {
    throw new AppError(`Trial ${n} already exists for this problem`, 409);
  }
  return prisma.dsaAttempt.create({ data: { ...dto, n, problemId: problem.id } });
}

export async function updateAttempt(id: number, dto: UpdateAttemptDto) {
  const attempt = await prisma.dsaAttempt.findUnique({ where: { id } });
  if (!attempt) throw new AppError(`Attempt ${id} not found`, 404);
  return prisma.dsaAttempt.update({ where: { id }, data: dto });
}

// ─── Stats & Due ──────────────────────────────────────────────────────────────

export async function getStats() {
  const weeks = await listWeeks();
  const all = weeks.flatMap((w) => w.problems);
  const inPlan = (p: DsaProblem) => p.slot !== "W";
  const cleared = (p: DsaProblem) => p.status === "Cleared";
  const solved = all.filter((p) => inPlan(p) && cleared(p));
  const rated = solved.filter((p) => p.gotItCold !== null);

  return {
    planTotal: PLAN_TOTAL,
    solved: solved.length,
    gotItColdRate: rated.length ? rated.filter((p) => p.gotItCold).length / rated.length : null,
    upNext: all.find((p) => p.status === "Pending") ?? null,
    weeks: weeks.map((w) => {
      const plan = w.problems.filter(inPlan);
      const days = [...new Set(plan.map((p) => p.day))].map((day) => {
        const dayProblems = plan.filter((p) => p.day === day);
        return {
          day,
          cleared: dayProblems.filter(cleared).length,
          total: dayProblems.length,
          clearedLc: dayProblems.filter(cleared).map((p) => p.lcNumber),
          next: dayProblems.find((p) => !cleared(p)) ?? null,
        };
      });
      return { week: w.week, title: w.title, cleared: plan.filter(cleared).length, total: plan.length, days };
    }),
  };
}

/**
 * Re-solves due on or before `date`, in the student's order (rule of 2026-10-18):
 * fewest re-solve sessions first, then the oldest due date.
 */
export async function getDue(date = todayIso()) {
  const problems = await prisma.dsaProblem.findMany({
    where: { status: "Cleared" },
    include: { attempts: { select: { session: true } } },
  });
  return problems
    .map(({ attempts, ...p }) => ({ ...p, due: effectiveDue(p), resolves: resolveCount(attempts) }))
    .filter((p): p is typeof p & { due: string } => p.due !== null && p.due <= date)
    .sort((a, b) => a.resolves - b.resolves || a.due.localeCompare(b.due));
}

// ─── Learnings ────────────────────────────────────────────────────────────────

const toRefs = (s: string) => (s ? s.split(",").map(Number) : []);

export async function listLearnings() {
  const rows = await prisma.dsaLearning.findMany({ orderBy: { number: "asc" } });
  return rows.map((l) => ({ ...l, lcRefs: toRefs(l.lcRefs) }));
}

export async function getLearning(number: number) {
  const l = await prisma.dsaLearning.findUnique({ where: { number } });
  if (!l) throw new AppError(`Learning §${number} not found`, 404);
  return { ...l, lcRefs: toRefs(l.lcRefs) };
}

export async function createLearning(dto: CreateLearningDto) {
  const last = await prisma.dsaLearning.findFirst({ orderBy: { number: "desc" } });
  const number = dto.number ?? (last?.number ?? 0) + 1;
  if (await prisma.dsaLearning.findUnique({ where: { number } })) {
    throw new AppError(`Learning §${number} already exists`, 409);
  }
  const l = await prisma.dsaLearning.create({
    data: { number, title: dto.title, bodyMd: dto.bodyMd, lcRefs: dto.lcRefs.join(",") },
  });
  return { ...l, lcRefs: toRefs(l.lcRefs) };
}

export async function updateLearning(number: number, dto: UpdateLearningDto) {
  const current = await getLearning(number);
  const l = await prisma.dsaLearning.update({
    where: { number },
    data: {
      title: dto.title,
      bodyMd: dto.appendMd ? `${current.bodyMd}\n\n${dto.appendMd}` : dto.bodyMd,
      repeatCount: dto.repeated ? current.repeatCount + 1 : undefined,
      lcRefs: dto.lcRefs ? [...new Set([...current.lcRefs, ...dto.lcRefs])].join(",") : undefined,
    },
  });
  return { ...l, lcRefs: toRefs(l.lcRefs) };
}
