/**
 * Server-side client for the backend API (backend/, Express on :8005).
 * Called from Server Components only; the browser never talks to the API directly.
 */
import { notFound } from "next/navigation";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8005/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

async function get<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  } catch {
    throw new ApiError(`Backend not reachable at ${API_URL}. Is \`pnpm dev\` running?`, 503);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new ApiError(body?.message ?? `HTTP ${res.status}`, res.status);
  return body.data as T;
}

/** Turns the API's 404 into Next's not-found page; other errors go to app/error.tsx. */
export async function orNotFound<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

// ─── Types (mirror backend/prisma/schema.prisma) ──────────────────────────────

export interface DsaProblem {
  id: string;
  week: number;
  day: number;
  slot: string;
  lcNumber: number | null;
  title: string;
  url: string | null;
  level: "Easy" | "Medium" | "Hard";
  pattern: string;
  status: "Pending" | "Cleared";
  dateSolved: string | null;
  gotItCold: boolean | null;
  gotItColdNote: string | null;
  resolveDue: string | null;
  keyTakeaway: string;
  solvedCold: string | null;
  nextDue: string | null;
  recallCard: string | null;
  retentionNotes: string | null;
  retroMd: string | null;
}

export interface DsaAttempt {
  id: number;
  n: number;
  name: string;
  verdict: string;
  note: string | null;
  session: string | null;
  date: string | null;
  issue: string | null;
  why: string | null;
  fix: string | null;
  bodyMd: string;
}

export interface DsaWeek {
  week: number;
  title: string;
  problems: (DsaProblem & { _count: { attempts: number } })[];
}

export interface DsaStats {
  planTotal: number;
  solved: number;
  gotItColdRate: number | null;
  upNext: DsaProblem | null;
  weeks: { week: number; title: string; cleared: number; total: number }[];
}

export interface DsaLearning {
  number: number;
  title: string;
  bodyMd: string;
  repeatCount: number;
  lcRefs: number[];
  updatedAt: string;
}

export interface DocumentRow {
  id: string;
  kind: string;
  title: string;
  summary: string | null;
  date: string | null;
  format: "md" | "json";
  sourcePath: string | null;
  updatedAt: string;
  lesson: { number: number; weekday: string; week: number | null; day: number | null; topic: string } | null;
  story: {
    number: number | null;
    category: string | null;
    takeaway: string | null;
    status: "skipped" | "written";
    shownCount: number;
  } | null;
  teamMeeting: { present: string } | null;
}

export interface LessonRow {
  id: string;
  number: number;
  date: string | null;
  title: string;
  weekday: string;
  week: number | null;
  day: number | null;
  topic: string;
  tasksTotal: number;
  tasksDone: number;
  checkInDone: boolean;
  checkIn: { energy: number | null; load: string | null; quizScore: string | null } | null;
  problems: { lcNumber: number; role: "new" | "resolve"; optional: boolean; title: string | null; done: boolean }[];
}

export interface ReviewCard {
  code: string;
  cue: string;
  type: string;
  sourceMd: string;
  box: number;
  nextDue: string | null;
  holdNote: string | null;
  retired: boolean;
  lastResult: "correct" | "partial" | "missed" | null;
}

export interface CheckIn {
  energy: number | null;
  load: string | null;
  confidenceDsa: number | null;
  confidenceSd1: number | null;
  confidenceSd2: number | null;
  confidenceMain: number | null;
  confidenceLld: number | null;
  confused: string | null;
  remembered: string | null;
  tomorrow: string | null;
  quizScore: string | null;
  tasks: { task: string; status: "done" | "partly" | "skipped"; note: string | null }[];
  answers: { question: string; grade: "correct" | "partial" | "missed"; cardCode: string | null; note: string | null }[];
}

export interface Kind {
  kind: string;
  label: string;
  count: number;
}

// ─── Endpoints ────────────────────────────────────────────────────────────────

export const api = {
  stats: () => get<DsaStats>("/dsa/stats"),
  due: () => get<(DsaProblem & { due: string; resolves: number })[]>("/dsa/due"),
  weeks: () => get<DsaWeek[]>("/dsa/weeks"),
  problem: (ref: string) => get<DsaProblem & { attempts: DsaAttempt[] }>(`/dsa/problems/${encodeURIComponent(ref)}`),
  learnings: () => get<DsaLearning[]>("/dsa/learnings"),
  kinds: () => get<Kind[]>("/documents/kinds"),
  reviewCards: () => get<ReviewCard[]>("/review/cards"),
  /** null when that day has no check-in yet */
  checkIn: (date: string) =>
    get<CheckIn>(`/check-ins/${date}`).catch((e) => {
      if (e instanceof ApiError && e.status === 404) return null;
      throw e;
    }),
  lessons: () => get<LessonRow[]>("/documents/lessons"),
  documents: (kind: string, extra = "") => get<DocumentRow[]>(`/documents?kind=${encodeURIComponent(kind)}${extra}`),
  document: (id: string) => get<DocumentRow & { content: string }>(`/documents/${encodeURIComponent(id)}`),
  bySource: (path: string) =>
    get<DocumentRow & { content: string }>(`/documents/by-source?path=${encodeURIComponent(path)}`),
  dsaPlan: () => get<DsaPlanWeek[]>("/dsa/plan"),
  designStats: (kind: DesignKind) => get<DesignStats>(`/design/${kind}/stats`),
  designProblems: (kind: DesignKind) => get<DesignProblem[]>(`/design/${kind}/problems`),
  designSessions: (kind: DesignKind) => get<DesignSession[]>(`/design/${kind}/sessions`),
  designLearnings: (kind: DesignKind) => get<DesignLearning[]>(`/design/${kind}/learnings`),
};

// ─── Plans and design tracks ──────────────────────────────────────────────────

export interface DsaPlanWeek {
  week: number;
  title: string;
  intro: string | null;
  days: { day: number; title: string; focusMd: string | null }[];
  problems: DsaProblem[];
}

export type DesignKind = "lld" | "hld";

export interface DesignProblem {
  number: number;
  name: string;
  track: "backend" | "frontend";
  tier: string | null;
  testing: string;
  askedAt: string | null;
  plannedWeek: number | null;
  status: "todo" | "in-progress" | "practised" | "interview-ready";
  notes: string | null;
  _count: { sessions: number };
}

export interface DesignSession {
  number: number;
  date: string;
  dateNote: string | null;
  project: string | null;
  projectPath: string | null;
  task: string;
  mode: string | null;
  timeSpent: string | null;
  verdict: "interview-ready" | "works-but" | "wrong" | "pending" | "skipped";
  verdictNote: string | null;
  selfScore: number | null;
  reviewScore: number | null;
  mainIssue: string | null;
  learningRef: string | null;
  problem: { number: number; name: string } | null;
}

export interface DesignLearning {
  number: number;
  mistake: string;
  seenIn: string;
  rule: string;
  repeatCount: number;
}

export interface DesignStats {
  problems: number;
  byStatus: Record<string, number>;
  sessions: number;
  byVerdict: Record<string, number>;
  avgScore: number | null;
  inProgress: DesignProblem[];
  nextPlanned: DesignProblem | null;
  latestSession: DesignSession | null;
}
