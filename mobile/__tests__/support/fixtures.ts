/**
 * Made-up API answers for the screen tests, shaped like /api/v1's. `respond` answers a request
 * the way the Prep API does: the { success, message, data } envelope, or a 404.
 */
import type {
  DesignLearning,
  DesignProblem,
  DesignSession,
  DesignStats,
  DocumentRow,
  DsaAttempt,
  DsaLearning,
  DsaPlanWeek,
  DsaProblem,
  DsaStats,
  DsaWeek,
  DueProblem,
  HldCheck,
  Kind,
  LessonGate,
  LessonRow,
  OwnHld,
  PracticeProgress,
  ReviewCard,
  Scheduler,
  StoryIdea,
  TeamDecision,
  TeamInboxItem,
  TeamMeeting,
  TeamNeed,
} from "@/api/types";
import { todayIso } from "@/lib/dates";

export const TODAY = todayIso();

export const problem: DsaProblem = {
  id: "w1d1a",
  week: 1,
  day: 1,
  slot: "A",
  lcNumber: 215,
  title: "Kth Largest Element in an Array",
  url: "https://leetcode.com/problems/kth-largest-element-in-an-array/",
  level: "Medium",
  pattern: "Heap",
  status: "Cleared",
  dateSolved: "2026-12-10",
  gotItCold: true,
  gotItColdNote: null,
  resolveDue: "2026-12-20",
  keyTakeaway: "Keep a min-heap of size k.",
  solvedCold: null,
  nextDue: "2026-12-20",
  recallCard: null,
  retentionNotes: null,
  retroMd: "## Retro\nUsed **heapq**.",
};

const attempt: DsaAttempt = {
  id: 1,
  n: 1,
  name: "Trial 1",
  verdict: "Accepted",
  note: null,
  session: "2026-12-10",
  date: "2026-12-10",
  issue: "Off by one",
  why: "Rushed",
  fix: "Checked bounds",
  bodyMd: "Notes",
};

export const lesson: LessonRow = {
  id: "lesson-41",
  number: 41,
  date: TODAY,
  title: "Lesson 41: Heaps",
  weekday: "Mon",
  week: 6,
  day: 1,
  topic: "Heaps",
  tasksTotal: 3,
  tasksDone: 1,
  checkInDone: false,
  readAt: null,
  checkIn: null,
  problems: [
    { lcNumber: 215, role: "new", optional: false, batch: 1, title: "Kth Largest", done: true },
    { lcNumber: 347, role: "new", optional: false, batch: 1, title: "Top K Frequent", done: false },
  ],
};

const olderLesson: LessonRow = { ...lesson, id: "lesson-40", number: 40, date: "2026-12-01", topic: "Graphs", readAt: "2026-12-01T10:00:00Z" };

export const story: DocumentRow = {
  id: "story-7",
  kind: "story",
  title: "Design a rate limiter",
  summary: "Token buckets",
  date: "2026-12-12",
  format: "md",
  sourcePath: null,
  updatedAt: "2026-12-12T10:00:00Z",
  lesson: null,
  story: { number: 7, category: "Infra", takeaway: "Buckets", status: "written", shownCount: 1, track: "hld", source: "daily" },
  teamMeeting: null,
};

const fsdStory: DocumentRow = { ...story, id: "story-8", title: "Design a news feed UI", story: { ...story.story!, number: 8, track: "fsd", status: "skipped" } };

const lessonDoc: DocumentRow = {
  ...story,
  id: lesson.id,
  kind: "lesson",
  title: lesson.title,
  date: TODAY,
  sourcePath: "interviews/plan/lessons/today.md",
  lesson: { number: 41, weekday: "Mon", week: 6, day: 1, topic: "Heaps", readAt: null },
  story: null,
};

const guideDoc: DocumentRow = {
  ...story,
  id: "guide-1",
  kind: "system-design",
  title: "Plan #3: URL shortener",
  summary: "Plan #3 walkthrough",
  sourcePath: "interviews/system-design/hld/url-shortener.md",
  story: null,
};

const designProblem: DesignProblem = {
  number: 3,
  name: "Parking lot",
  track: "backend",
  tier: "A",
  testing: "OOP",
  askedAt: null,
  plannedWeek: 1,
  status: "in-progress",
  notes: null,
  _count: { sessions: 1 },
};

const designSession: DesignSession = {
  number: 1,
  date: TODAY,
  dateNote: null,
  project: "Parking lot",
  projectPath: "lld/parking-lot",
  task: "Module 1 build",
  mode: null,
  timeSpent: "90 min",
  verdict: "works-but",
  verdictNote: "Missed an edge case",
  selfScore: 3,
  reviewScore: 3,
  mainIssue: "Edge cases",
  learningRef: "M1",
  problem: { number: 3, name: "Parking lot" },
};

const designStats: DesignStats = {
  problems: 1,
  byStatus: { "in-progress": 1 },
  sessions: 1,
  byVerdict: { "works-but": 1 },
  avgScore: 3,
  inProgress: [designProblem],
  nextPlanned: null,
  latestSession: designSession,
};

const gate: LessonGate = {
  date: TODAY,
  ready: false,
  reason: "Waiting on Story #7",
  previousLesson: { date: "2026-12-01", title: "Lesson 40" },
  tracks: [
    { track: "DSA", over: true, open: [], done: ["LC 215"] },
    { track: "HLD", over: false, open: ["Story #7 — Design a rate limiter"], done: [] },
    { track: "SD", over: null, open: [], done: [] },
  ],
};

const card: ReviewCard = {
  code: "C12",
  cue: "Why a **min**-heap for the k largest?",
  type: "concept",
  sourceMd: "Lesson 41",
  box: 2,
  nextDue: TODAY,
  holdNote: null,
  retired: false,
  lastResult: "partial",
};

export const check: HldCheck = {
  date: TODAY,
  story: { number: 7, id: "story-7", title: "Design a rate limiter", status: "written", source: "daily", track: "hld", writtenAt: TODAY, passedAt: null },
  needsWriteUp: false,
  turns: [{ id: 1, question: "Where does the counter live?", answer: "Redis", grade: "correct", feedback: "Good." }],
  pendingQuestion: "What happens when Redis is down?",
  stopped: false,
  minQuestions: 3,
  blockers: [],
  lastNote: null,
};

const scheduler: Scheduler = {
  id: "prep-lesson.timer",
  source: "systemd",
  name: "Daily lesson",
  description: "Writes the lesson",
  enabled: true,
  state: "active",
  running: false,
  schedules: ["*-*-* 05:00"],
  persistent: true,
  nextRun: "2026-12-15T05:00:00Z",
  lastRun: "2026-12-14T05:00:00Z",
  lastResult: "success",
  lastExitCode: 0,
  command: "prep lesson",
  unitFile: null,
  about: "Writes **today's** lesson",
  recentLog: [{ time: "2026-12-14T05:00:00Z", message: "done" }],
};

const plan: DsaPlanWeek = {
  week: 1,
  title: "Heaps",
  intro: "This week: **heaps**.",
  days: [{ day: 1, title: "Top k", focusMd: "Min-heap" }],
  problems: [problem],
};

const kinds: Kind[] = [
  { kind: "lesson", label: "Lessons", count: 2 },
  { kind: "story", label: "Stories", count: 2 },
  { kind: "system-design", label: "System design", count: 1 },
];

const README = "# Parking lot\n## The question\nDesign a parking lot.\n## Module records\n### Module 1: Spots\n- **What was asked:** Model spots. Done when: tests pass";
const DOC = "# Heaps\n\nA heap keeps the $k$ largest.\n\n```mermaid\ngraph TD; A-->B\n```\n\n[Two sum](/dsa/1)";

/** One response per API path (query included). Functions get the parsed URL. */
const routes: Record<string, unknown> = {
  "/dsa/stats": {
    planTotal: 120,
    solved: 40,
    gotItColdRate: 0.5,
    upNext: problem,
    weeks: [{ week: 1, title: "Heaps", cleared: 4, total: 6 }],
  } satisfies DsaStats,
  "/dsa/due": [{ ...problem, due: TODAY, resolves: 1 }] satisfies DueProblem[],
  "/dsa/weeks": [{ week: 1, title: "Heaps", problems: [{ ...problem, _count: { attempts: 1 } }] }] satisfies DsaWeek[],
  "/dsa/problems/704": {
    ...problem,
    lcNumber: 704,
    title: "Binary Search",
    status: "Pending",
    solutionMd: "### Approach\nHalve the closed range each step.",
    solutionDate: "2026-12-18",
    solutionShownAt: null,
    attempts: [],
  },
  "/dsa/problems/215": {
    ...problem,
    solutionMd: "### Approach\nMin-heap of size k: the top is the kth largest.",
    solutionDate: "2026-12-18",
    solutionShownAt: null,
    attempts: [attempt],
  },
  "/dsa/learnings": [{ number: 1, title: "Check bounds", bodyMd: "Always **check** bounds.", repeatCount: 2, lcRefs: [215], updatedAt: TODAY }] satisfies DsaLearning[],
  "/dsa/plan": [plan],
  "/documents/kinds": kinds,
  "/review/cards": [card, { ...card, code: "C13", nextDue: "2027-01-10", lastResult: null }],
  "/review/practice": { date: TODAY, graded: 2, goal: 10 } satisfies PracticeProgress,
  "/documents/lessons": [lesson, olderLesson],
  [`/documents/${lesson.id}`]: { ...lessonDoc, content: DOC },
  "/documents/story-7": { ...story, content: "# Rate limiter\n\nToken bucket." },
  [`/check-ins/${TODAY}`]: null,
  "/scheduler": [scheduler],
  [`/scheduler/gate?date=`]: gate, // any date
  "/stories/7/check": check,
  "/team/inbox": [{ id: 1, date: TODAY, text: "VETO D2", handledAt: null, response: null }] satisfies TeamInboxItem[],
  "/team/decisions": [
    { number: 2, date: TODAY, decision: "Two problems a day", proposedBy: "coach", evidence: "x", filesChanged: "y", signal: "z", checkBy: TODAY, status: "testing", state: "active" },
  ] satisfies TeamDecision[],
  "/team/needs": [{ id: 1, date: TODAY, what: "Time", why: "Busy", status: "open", open: true }] satisfies TeamNeed[],
  "/team/meetings": [{ id: "m1", date: TODAY, title: "Team meeting", summary: "Talked" }] satisfies TeamMeeting[],
  "/team/status": { running: false, since: null },
};

function documentsFor(url: URL): DocumentRow[] {
  const kind = url.searchParams.get("kind");
  const status = url.searchParams.get("status");
  const track = url.searchParams.get("track");
  if (kind === "story") {
    let list = [story, fsdStory];
    if (track) list = list.filter((d) => d.story?.track === track);
    if (status === "passed") list = [];
    return list;
  }
  if (kind === "lesson") return [lessonDoc];
  if (kind === "system-design" || kind === "lld") return [guideDoc];
  return [];
}

function designFor(path: string): unknown {
  const m = path.match(/^\/design\/(lld|hld|fsd)\/(stats|problems|sessions|learnings)$/);
  if (!m) return undefined;
  switch (m[2]) {
    case "stats":
      return designStats;
    case "problems":
      return [designProblem];
    case "sessions":
      return [designSession];
    default:
      return [{ number: 1, mistake: "Forgot edge", seenIn: "S1", rule: "List **edges** first", repeatCount: 1 }] satisfies DesignLearning[];
  }
}

export function dataFor(rawUrl: string): { found: true; data: unknown } | { found: false } {
  const url = new URL(rawUrl);
  const path = url.pathname.replace(/^\/api\/v1/, "");
  const full = path + url.search;
  if (full in routes) return { found: true, data: routes[full] };
  if (path in routes && !url.search) return { found: true, data: routes[path] };
  if (path === "/scheduler/gate") return { found: true, data: gate };
  if (path === "/documents") return { found: true, data: documentsFor(url) };
  if (path === "/documents/by-source") {
    const p = url.searchParams.get("path") ?? "";
    if (p.endsWith("README.md")) return { found: true, data: { ...guideDoc, id: "readme", sourcePath: p, content: README } };
    return { found: true, data: { ...guideDoc, sourcePath: p, content: DOC } };
  }
  if (path === "/documents/guide-1") return { found: true, data: { ...guideDoc, content: "Plan #3 walkthrough\n\n# URL shortener" } };
  if (path === "/stories" && url.searchParams.get("source") === "own")
    return { found: true, data: [{ number: 9, id: "own-9", title: "My chat app", date: TODAY, status: "written", passedAt: null }] satisfies OwnHld[] };
  if (path === "/stories/ideas") return { found: true, data: [{ id: 1, topic: "CDN", usedOn: null, storyId: null, track: "hld" }] satisfies StoryIdea[] };
  const design = designFor(path);
  if (design !== undefined) return { found: true, data: design };
  return { found: false };
}

export type FetchLog = { method: string; url: string; body: string | undefined; auth: string | undefined }[];

/** A fetch that answers like the Prep API, recording each call. */
export function fakeApi(log: FetchLog = []) {
  return jest.fn(async (input: string, init: RequestInit = {}) => {
    const headers = (init.headers ?? {}) as Record<string, string>;
    log.push({ method: init.method ?? "GET", url: input, body: init.body as string | undefined, auth: headers.Authorization });
    if (headers.Authorization !== "Bearer test-token") {
      return new Response("Authentication required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Prep"' } });
    }
    if ((init.method ?? "GET") !== "GET") {
      return new Response(JSON.stringify({ success: true, message: "ok", data: null }), { status: 200 });
    }
    const r = dataFor(input);
    if (!r.found) return new Response(JSON.stringify({ success: false, message: `No route ${input}`, data: null }), { status: 404 });
    return new Response(JSON.stringify({ success: true, message: "ok", data: r.data }), { status: 200 });
  });
}
