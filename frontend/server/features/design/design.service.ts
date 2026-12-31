import { prisma } from "@server/lib/db";
import { expectedDesignMinutes } from "@/lib/problem-time";
import { AppError } from "@server/middlewares/errorHandler";
import type {
  CreateLearningDto,
  CreateProblemDto,
  CreateSessionDto,
  Kind,
  UpdateLearningDto,
  UpdateProblemDto,
  UpdateSessionDto,
} from "./design.schema";

/**
 * The three design rounds share one model: kind = lld (machine coding) | hld (backend
 * high-level design) | fsd (frontend system design).
 */

export const KIND_TITLE: Record<Kind, string> = {
  lld: "LLD / machine coding",
  hld: "HLD / backend system design",
  fsd: "Frontend system design",
};

async function problemId(kind: Kind, number: number | null | undefined) {
  if (number == null) return number;
  const p = await prisma.designProblem.findUnique({ where: { kind_number: { kind, number } } });
  if (!p) throw new AppError(`${kind.toUpperCase()} #${number} is not in the plan`, 400);
  return p.id;
}

// ─── Plan ─────────────────────────────────────────────────────────────────────

/** The plan, without the long question text (GET one problem for that). */
export async function listProblems(kind: Kind) {
  return prisma.designProblem.findMany({
    where: { kind },
    omit: { questionMd: true },
    orderBy: { number: "asc" },
    include: { _count: { select: { sessions: true } } },
  });
}

/** Adds a build / system at the end of the plan (number = next). Names are unique per kind. */
export async function createProblem(kind: Kind, dto: CreateProblemDto) {
  const same = await prisma.designProblem.findFirst({
    where: { kind, name: { equals: dto.name, mode: "insensitive" } },
  });
  if (same) throw new AppError(`"${dto.name}" is already #${same.number}`, 409);
  const last = await prisma.designProblem.findFirst({
    where: { kind },
    orderBy: { number: "desc" },
  });
  return prisma.designProblem.create({ data: { expectedMinutes: expectedDesignMinutes(kind, dto.track, dto.tier), ...dto, kind, number: (last?.number ?? 0) + 1 } });
}

/** One build / system with its sessions, newest first. */
export async function getProblem(kind: Kind, number: number) {
  const problem = await prisma.designProblem.findUnique({
    where: { kind_number: { kind, number } },
    include: {
      _count: { select: { sessions: true } },
      sessions: { orderBy: { number: "desc" } },
    },
  });
  if (!problem) throw new AppError(`${kind.toUpperCase()} #${number} is not in the plan`, 404);
  return problem;
}

export async function updateProblem(kind: Kind, number: number, dto: UpdateProblemDto) {
  await problemId(kind, number);
  return prisma.designProblem.update({ where: { kind_number: { kind, number } }, data: dto });
}

// ─── Tracker ──────────────────────────────────────────────────────────────────

export async function listSessions(kind: Kind) {
  return prisma.designSession.findMany({
    where: { kind },
    orderBy: { number: "desc" },
    include: { problem: { select: { number: true, name: true } } },
  });
}

export async function createSession(kind: Kind, dto: CreateSessionDto) {
  const { problemNumber, ...fields } = dto;
  const last = await prisma.designSession.findFirst({
    where: { kind },
    orderBy: { number: "desc" },
  });
  const id = await problemId(kind, problemNumber);
  const session = await prisma.designSession.create({
    data: { ...fields, kind, number: (last?.number ?? 0) + 1, problemId: id ?? null },
  });
  // A build/system with a session is at least in progress
  if (id)
    await prisma.designProblem.updateMany({
      where: { id, status: "todo" },
      data: { status: "in-progress" },
    });
  return session;
}

export async function updateSession(kind: Kind, number: number, dto: UpdateSessionDto) {
  const { problemNumber, ...fields } = dto;
  const existing = await prisma.designSession.findUnique({
    where: { kind_number: { kind, number } },
  });
  if (!existing) throw new AppError(`${kind.toUpperCase()} session ${number} not found`, 404);
  const id = problemNumber === undefined ? undefined : await problemId(kind, problemNumber);
  return prisma.designSession.update({
    where: { kind_number: { kind, number } },
    data: { ...fields, problemId: id },
  });
}

/** Counts for the tracker header: problems by status, sessions by verdict, the current focus. */
export async function getStats(kind: Kind) {
  const [problems, sessions] = await Promise.all([listProblems(kind), listSessions(kind)]);
  const count = <T>(items: T[], key: (t: T) => string) =>
    items.reduce<Record<string, number>>(
      (acc, t) => ({ ...acc, [key(t)]: (acc[key(t)] ?? 0) + 1 }),
      {}
    );
  const scored = sessions
    .map((s) => s.reviewScore ?? s.selfScore)
    .filter((n): n is number => n !== null);
  return {
    problems: problems.length,
    byStatus: count(problems, (p) => p.status),
    sessions: sessions.length,
    byVerdict: count(sessions, (s) => s.verdict),
    avgScore: scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null,
    inProgress: problems.filter((p) => p.status === "in-progress"),
    nextPlanned:
      problems
        .filter((p) => p.status === "todo" && p.plannedWeek !== null)
        .sort((a, b) => a.plannedWeek! - b.plannedWeek! || a.number - b.number)[0] ?? null,
    latestSession: sessions[0] ?? null,
  };
}

// ─── Learnings ────────────────────────────────────────────────────────────────

export async function listLearnings(kind: Kind) {
  return prisma.designLearning.findMany({ where: { kind }, orderBy: { number: "asc" } });
}

export async function createLearning(kind: Kind, dto: CreateLearningDto) {
  const last = await prisma.designLearning.findFirst({
    where: { kind },
    orderBy: { number: "desc" },
  });
  return prisma.designLearning.create({ data: { ...dto, kind, number: (last?.number ?? 0) + 1 } });
}

export async function updateLearning(kind: Kind, number: number, dto: UpdateLearningDto) {
  const current = await prisma.designLearning.findUnique({
    where: { kind_number: { kind, number } },
  });
  if (!current) throw new AppError(`${kind.toUpperCase()} learning §${number} not found`, 404);
  const { appendSeenIn, repeated, ...fields } = dto;
  return prisma.designLearning.update({
    where: { kind_number: { kind, number } },
    data: {
      ...fields,
      seenIn: appendSeenIn ? `${current.seenIn}; ${appendSeenIn}` : fields.seenIn,
      repeatCount: repeated ? current.repeatCount + 1 : undefined,
    },
  });
}

// ─── Markdown view, for read-only agents ──────────────────────────────────────

const VERDICT_ICON: Record<string, string> = {
  "interview-ready": "✅",
  "works-but": "🟡",
  wrong: "❌",
  pending: "⬜",
  skipped: "⬜",
};

export async function trackerMarkdown(kind: Kind): Promise<string> {
  const [problems, sessions, learnings] = await Promise.all([
    listProblems(kind),
    listSessions(kind),
    listLearnings(kind),
  ]);
  const cell = (s: string | number | null | undefined) => String(s ?? "—").replace(/\|/g, "\\|");
  const title = KIND_TITLE[kind];
  const out = [
    `# ${title}: plan, tracker and learnings`,
    "",
    `> Generated from the prep app's database (GET /api/v1/design/${kind}/export.md). Do not edit: write through the API.`,
    "",
    "## Plan",
    "",
    "| # | Name | Track | Tier | Tests | Planned week | Status | Sessions | Expected min | Time taken (min) |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...problems.map(
      (p) =>
        `| ${p.number} | ${cell(p.name)} | ${p.track} | ${cell(p.tier)} | ${cell(p.testing)} | ${cell(p.plannedWeek)} | ${p.status} | ${p._count.sessions} | ${p.expectedMinutes} | ${cell(p.timeTakenMinutes)} |`
    ),
    "",
    "## Session log (newest first)",
    "",
    "| # | Date | Project | Task | Mode | Time | Verdict | Self / Review | Main issue | Learning § |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...sessions.map(
      (s) =>
        `| ${s.number} | ${s.date}${s.dateNote ? ` (${s.dateNote})` : ""} | ${cell(s.project ?? s.problem?.name)} | ${cell(s.task)} | ${cell(s.mode)} | ${cell(s.timeSpent)} | ${VERDICT_ICON[s.verdict]} ${cell(s.verdictNote ?? s.verdict)} | ${cell(s.selfScore)} / ${cell(s.reviewScore)} | ${cell(s.mainIssue)} | ${cell(s.learningRef)} |`
    ),
    "",
    "## Recurring mistakes",
    "",
    "| § | Mistake | Seen in | The rule | Times |",
    "|---|---|---|---|---|",
    ...learnings.map(
      (l) =>
        `| ${l.number} | ${cell(l.mistake)} | ${cell(l.seenIn)} | ${cell(l.rule)} | ${l.repeatCount} |`
    ),
  ];
  return out.join("\n") + "\n";
}
