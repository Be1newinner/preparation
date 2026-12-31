/**
 * Server-side client for the prep API (server/, Express served from pages/api/v1 by this app).
 * Called from Server Components and Server Actions; the browser talks to the API directly only
 * for the chat stream (components/ai-chat.tsx).
 */
import { cache } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { API_URL, apiHeaders } from "@/lib/api-base";
import { canExposeErrors } from "@/lib/auth";
import { isDateScopedPath, invalidationTagsForMutation, tagsForGetPath } from "@/lib/cache-tags";
import { todayIso } from "@/lib/dates";
import { dispatchApiRequest } from "@server/dispatch";
import { getCached, invalidateTags, renderTagVersions } from "@server/lib/cache";

/** One snapshot of cache versions per request, taken without waiting on the DB (see renderTagVersions). */
export const getRequestTagVersions = cache(() => renderTagVersions());

export class ApiError extends Error {
  public digest?: string;

  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

const ERROR_DIGEST_PREFIX = "PREP_ERR:";

async function incomingAuthHeader(): Promise<string | null> {
  try {
    return (await headers()).get("authorization");
  } catch {
    return null;
  }
}

/**
 * Next.js redacts `error.message` across Server Component boundaries in production,
 * but forwards `error.digest` verbatim to `app/error.tsx`. Only attach real details
 * when `canExposeErrors` confirms dev mode or an authenticated `PREP_TOKEN` request.
 */
function withExposedDigest(err: ApiError, expose: boolean, stack?: string): ApiError {
  if (!expose) return err;
  const payload = JSON.stringify({
    message: err.message.slice(0, 1000),
    status: err.status,
    ...(stack ? { stack: stack.slice(0, 2000) } : {}),
  });
  err.digest = `${ERROR_DIGEST_PREFIX}${payload}`;
  return err;
}

async function request<T>(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<T> {
  const callerAuth = await incomingAuthHeader();
  const expose = canExposeErrors(callerAuth);

  if (process.env.API_URL) {
    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, {
        method,
        headers: apiHeaders(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        cache: "no-store",
      });
    } catch (e) {
      const cause = (e as Error & { cause?: { message?: string } }).cause?.message;
      const detail = cause || (e instanceof Error ? e.message : String(e));
      throw withExposedDigest(
        new ApiError(`Backend not reachable at ${API_URL}: ${detail}`, 503),
        expose,
        e instanceof Error ? e.stack : undefined
      );
    }
    const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T; message?: string; stack?: string } | null;
    if (!res.ok || !json?.success) {
      throw withExposedDigest(new ApiError(json?.message ?? `HTTP ${res.status}`, res.status), expose, json?.stack);
    }
    return json.data as T;
  }

  let res: { status: number; text: string };
  try {
    const reqHeaders = callerAuth ? { authorization: callerAuth } : apiHeaders();
    res = await dispatchApiRequest({ method, path, headers: reqHeaders, body });
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    throw withExposedDigest(
      new ApiError(`API dispatch failed on ${method} ${path}: ${detail}`, 500),
      expose,
      e instanceof Error ? e.stack : undefined
    );
  }

  let json: { success?: boolean; data?: T; message?: string; stack?: string } | null = null;
  try {
    json = res.text ? (JSON.parse(res.text) as { success?: boolean; data?: T; message?: string; stack?: string }) : null;
  } catch {
    json = null;
  }
  if (res.status >= 400 || !json?.success) {
    const fallback = res.text ? `HTTP ${res.status}: ${res.text.slice(0, 300)}` : `HTTP ${res.status}`;
    throw withExposedDigest(new ApiError(json?.message ?? fallback, res.status), expose, json?.stack);
  }
  return json.data as T;
}

async function get<T>(path: string): Promise<T> {
  const tags = tagsForGetPath(path);
  if (!tags || process.env.API_URL || process.env.NODE_ENV === "test") {
    return request<T>("GET", path);
  }
  const versions = await getRequestTagVersions();
  const key = isDateScopedPath(path) ? `${path}@${todayIso()}` : path;
  return getCached(key, tags, () => request<T>("GET", path), versions);
}

/** Writes, for Server Actions (app/hld/check/actions.ts). */
export async function post<T>(path: string, body: unknown = {}): Promise<T> {
  const data = await request<T>("POST", path, body);
  await invalidateTags(invalidationTagsForMutation(path));
  return data;
}

/** Partial updates, for Server Actions (app/dsa/actions.ts). */
export async function patch<T>(path: string, body: unknown): Promise<T> {
  const data = await request<T>("PATCH", path, body);
  await invalidateTags(invalidationTagsForMutation(path));
  return data;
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

// ─── Types (mirror prisma/schema.prisma) ──────────────────────────────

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
  /** Target time to finish, in minutes */
  expectedMinutes: number;
  /** Minutes the last successful solve took */
  timeTakenMinutes: number | null;
  keyTakeaway: string;
  solvedCold: string | null;
  nextDue: string | null;
  recallCard: string | null;
  retentionNotes: string | null;
  retroMd: string | null;
  solutionMd: string | null;
  solutionDate: string | null;
  solutionShownAt: string | null;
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
  lesson: {
    number: number;
    weekday: string;
    week: number | null;
    day: number | null;
    topic: string;
    readAt: string | null;
  } | null;
  story: {
    number: number | null;
    category: string | null;
    takeaway: string | null;
    status: "skipped" | "written" | "passed";
    expectedMinutes: number;
    timeTakenMinutes: number | null;
    shownCount: number;
    track: StoryTrack;
    source: "daily" | "own";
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
  readAt: string | null; // YYYY-MM-DD marked read on the dashboard
  checkIn: { energy: number | null; load: string | null; quizScore: string | null } | null;
  /** batch: 1 = the lesson's own set; 2+ = the next plan day's, pulled in from the Today page */
  problems: {
    lcNumber: number;
    role: "new" | "resolve";
    optional: boolean;
    batch: number;
    title: string | null;
    done: boolean;
    lastUpdated: string | null; // ISO time of the latest logged trial; null = not tried yet
  }[];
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

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  tools: string | null; // one summary per line
  createdAt: string;
}

/**
 * The header's Claude menu. `mode`: how the graders reach Claude, the local CLI (subscription) or
 * the Anthropic API key (billed per token); the hosted app is always "api". `available`: which
 * modes can be picked here. CLI logins: "main" = ~/.claude, "gsb" = ~/.gsb/config (claude-gsb),
 * "tsd" = ~/.tsd/config (claude-tsd);
 * empty when there is no CLI.
 */
export interface ClaudeAccounts {
  mode: "cli" | "api";
  hosted: boolean;
  available: { cli: boolean; api: boolean };
  model: string;
  current: "main" | "gsb" | "tsd";
  accounts: { id: "main" | "gsb" | "tsd"; email: string | null }[];
}

export interface ChatSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface AnnotationEntry {
  id: number;
  question: string;
  answer: string;
  createdAt: string;
}

export interface PageAnnotation {
  id: string;
  scopeKey: string;
  quote: string;
  prefix: string;
  suffix: string;
  sessionId: string;
  createdAt: string;
  updatedAt: string;
  entries: AnnotationEntry[];
}

export interface TeamInboxItem {
  id: number;
  date: string;
  text: string;
  handledAt: string | null;
  response: string | null;
}

export interface TeamDecision {
  number: number;
  date: string;
  decision: string;
  proposedBy: string;
  evidence: string;
  filesChanged: string;
  signal: string;
  checkBy: string;
  status: string;
  state: "active" | "unclear" | "kept" | "reverted" | "vetoed" | "closed";
}

export interface TeamNeed {
  id: number;
  date: string;
  what: string;
  why: string;
  status: string;
  open: boolean;
}

export interface TeamMeeting {
  id: string;
  date: string | null;
  title: string;
  summary: string | null;
}

export interface GradedAnswer {
  code: string;
  grade: "correct" | "partial" | "missed";
  feedback: string;
  modelAnswer: string;
  box: number;
  nextDue: string | null;
  retired: boolean;
}

export interface PracticeProgress {
  date: string;
  graded: number;
  goal: number;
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
  practice: () => get<PracticeProgress>("/review/practice"),
  /** With `page` (a dashboard path), only the chats started on that page */
  chats: (page?: string) => get<ChatSummary[]>(`/chat/sessions${page ? `?page=${encodeURIComponent(page)}` : ""}`),
  claudeAccounts: () => get<ClaudeAccounts>("/chat/account"),
  chat: (id: string) =>
    get<
      ChatSummary & {
        messages: ChatMessage[];
        running: boolean;
        annotation: { id: string; scopeKey: string; quote: string } | null;
      }
    >(`/chat/sessions/${encodeURIComponent(id)}`),
  teamInbox: () => get<TeamInboxItem[]>("/team/inbox"),
  teamDecisions: () => get<TeamDecision[]>("/team/decisions"),
  teamNeeds: () => get<TeamNeed[]>("/team/needs"),
  teamMeetings: () => get<TeamMeeting[]>("/team/meetings"),
  teamStatus: () => get<{ running: boolean; since: string | null }>("/team/status"),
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
  designProblem: (kind: DesignKind, n: number) => get<DesignProblem & { questionMd: string | null; sessions: DesignSession[] }>(`/design/${kind}/problems/${n}`),
  lldSolution: (n: number) => get<SolutionFile[]>(`/design/lld/problems/${n}/solution`),
  designSessions: (kind: DesignKind) => get<DesignSession[]>(`/design/${kind}/sessions`),
  designLearnings: (kind: DesignKind) => get<DesignLearning[]>(`/design/${kind}/learnings`),
  concepts: (track: ConceptTrack) => get<ConceptRow[]>(`/concepts/${track}`),
  concept: (track: ConceptTrack, slug: string) => get<Concept>(`/concepts/${track}/${encodeURIComponent(slug)}`),
  schedulers: () => get<Scheduler[]>("/scheduler"),
  lessonGate: (date: string) => get<LessonGate>(`/scheduler/gate?date=${date}`),
  ownHlds: (track: StoryTrack) =>
    get<{ number: number; id: string; title: string; date: string | null; status: "skipped" | "written" | "passed"; passedAt: string | null }[]>(
      `/stories?source=own&track=${track}`,
    ),
  hldCheck: (n: number) => get<HldCheck>(`/stories/${n}/check`),
  storyIdeas: (track: StoryTrack) => get<StoryIdea[]>(`/stories/ideas?track=${track}`),
};

/** A backlog topic for a future daily story (`usedOn` is set once a story was made from it). */
export interface StoryIdea {
  id: number;
  topic: string;
  usedOn: string | null;
  storyId: string | null;
  track: StoryTrack;
}

// ─── Concepts ─────────────────────────────────────────────────────────────────

export type ConceptTrack =
  | "dsa" | "lld" | "hld" | "fsd" | "python" | "node"
  | "databases" | "sql" | "postgresql" | "mongodb" | "redis";

/** A chapter in the list, without its body */
export interface ConceptRow {
  slug: string;
  position: number;
  group: string;
  title: string;
  summary: string;
  _count: { questions: number };
}

export interface Concept extends Omit<ConceptRow, "_count"> {
  track: ConceptTrack;
  bodyMd: string;
  questions: { id: number; position: number; question: string; answerMd: string }[];
  prev: { slug: string; title: string } | null;
  next: { slug: string; title: string } | null;
}

// ─── Schedulers (read live from systemd / crontab, not the database) ─────────

export interface Scheduler {
  id: string;
  source: "systemd" | "cron";
  name: string;
  description: string | null;
  enabled: boolean;
  state: string;
  running: boolean;
  schedules: string[];
  persistent: boolean;
  nextRun: string | null;
  lastRun: string | null;
  lastResult: string | null;
  lastExitCode: number | null;
  command: string;
  unitFile: string | null;
  about: string | null;
  recentLog: { time: string; message: string }[];
}

// ─── Plans and design tracks ──────────────────────────────────────────────────

export interface DsaPlanWeek {
  week: number;
  title: string;
  intro: string | null;
  days: { day: number; title: string; focusMd: string | null }[];
  problems: DsaProblem[];
}

/** lld = machine coding · hld = backend high-level design · fsd = frontend system design */
export type DesignKind = "lld" | "hld" | "fsd";

/** The round a story belongs to: backend HLD or frontend system design. */
export type StoryTrack = "hld" | "fsd";

export interface DesignProblem {
  number: number;
  name: string;
  track: "backend" | "frontend" | "fde";
  tier: string | null;
  testing: string;
  askedAt: string | null;
  plannedWeek: number | null;
  status: "todo" | "in-progress" | "practised" | "interview-ready";
  notes: string | null;
  /** Target time to finish, in minutes */
  expectedMinutes: number;
  /** Minutes the last successful solve took */
  timeTakenMinutes: number | null;
  _count: { sessions: number };
}

/** One file of an LLD reference solution (llds_sol/). */
export interface SolutionFile {
  /** Relative to llds_sol/, e.g. "sde2-backend/05-parking-lot/demo.ts" */
  path: string;
  content: string;
}

export type SolutionLanguage = "typescript" | "python";

/** The result of running a solution's demo. exitCode is null when it was stopped. */
export interface SolutionRun {
  command: string;
  output: string;
  exitCode: number | null;
  durationMs: number;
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

export interface LessonGate {
  date: string;
  ready: boolean;
  reason: string;
  previousLesson: { date: string; title: string } | null;
  tracks: { track: "DSA" | "LLD" | "HLD" | "SD"; over: boolean | null; open: string[]; done: string[] }[];
}

export type OwnHldResult =
  | { status: "similar"; similar: { number: number | null; title: string; why: string; where: "story" | "plan" }[] }
  | { status: "created"; number: number };

// ─── HLD check (Claude asks and grades; the story is learnt only when it passes) ─

export interface HldCheck {
  date: string;
  story: { number: number; id: string; title: string; status: "skipped" | "written" | "passed"; source: "daily" | "own"; track: StoryTrack; writtenAt: string | null; passedAt: string | null; expectedMinutes: number; timeTakenMinutes: number | null };
  needsWriteUp: boolean;
  turns: { id: number; question: string; answer: string; grade: "correct" | "partial" | "missed"; feedback: string | null }[];
  pendingQuestion: string | null;
  stopped: boolean;
  minQuestions: number;
  blockers: string[];
  lastNote?: string | null;
}
