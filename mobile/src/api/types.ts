/**
 * Response types of the prep API (/api/v1). Copied from frontend/lib/api.ts, which mirrors
 * frontend/prisma/schema.prisma: keep the two in step when the API changes.
 */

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
  /** The approved SDE-2 solution; only on the single-problem endpoint (lists leave it out). */
  solutionMd?: string | null;
  solutionDate?: string | null;
  /** First date Claude showed it on request; the screen reveals it once Cleared or shown. */
  solutionShownAt?: string | null;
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

export type DueProblem = DsaProblem & { due: string; resolves: number };

export interface DsaLearning {
  number: number;
  title: string;
  bodyMd: string;
  repeatCount: number;
  lcRefs: number[];
  updatedAt: string;
}

export interface DsaPlanWeek {
  week: number;
  title: string;
  intro: string | null;
  days: { day: number; title: string; focusMd: string | null }[];
  problems: DsaProblem[];
}

/** The round a story belongs to: backend HLD or frontend system design. */
export type StoryTrack = "hld" | "fsd";

export type StoryStatus = "skipped" | "written" | "passed";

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
    status: StoryStatus;
    shownCount: number;
    track: StoryTrack;
    source: "daily" | "own";
  } | null;
  teamMeeting: { present: string } | null;
}

export type DocumentWithContent = DocumentRow & { content: string };

export interface LessonProblem {
  lcNumber: number;
  role: "new" | "resolve";
  optional: boolean;
  /** 1 = the lesson's own set; 2+ = the next plan day's, pulled in from the Today page */
  batch: number;
  title: string | null;
  done: boolean;
  /** ISO time of the latest logged trial; null = not tried yet (missing from an older server) */
  lastUpdated?: string | null;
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
  readAt: string | null;
  checkIn: { energy: number | null; load: string | null; quizScore: string | null } | null;
  problems: LessonProblem[];
}

export type Grade = "correct" | "partial" | "missed";

export interface ReviewCard {
  code: string;
  cue: string;
  type: string;
  sourceMd: string;
  box: number;
  nextDue: string | null;
  holdNote: string | null;
  retired: boolean;
  lastResult: Grade | null;
}

export interface GradedAnswer {
  code: string;
  grade: Grade;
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
  answers: { question: string; grade: Grade; cardCode: string | null; note: string | null }[];
}

export interface Kind {
  kind: string;
  label: string;
  count: number;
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

/** lld = machine coding · hld = backend high-level design · fsd = frontend system design */
export type DesignKind = "lld" | "hld" | "fsd";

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

export interface LessonGate {
  date: string;
  ready: boolean;
  reason: string;
  previousLesson: { date: string; title: string } | null;
  tracks: { track: "DSA" | "LLD" | "HLD" | "SD"; over: boolean | null; open: string[]; done: string[] }[];
}

export interface OwnHld {
  number: number;
  id: string;
  title: string;
  date: string | null;
  status: StoryStatus;
  passedAt: string | null;
}

export type OwnHldResult =
  | { status: "similar"; similar: { number: number | null; title: string; why: string; where: "story" | "plan" }[] }
  | { status: "created"; number: number };

/** A backlog topic for a future daily story (`usedOn` is set once a story was made from it). */
export interface StoryIdea {
  id: number;
  topic: string;
  usedOn: string | null;
  storyId: string | null;
  track: StoryTrack;
}

/** HLD check: Claude asks and grades; the story is learnt only when it passes. */
export interface HldCheck {
  date: string;
  story: {
    number: number;
    id: string;
    title: string;
    status: StoryStatus;
    source: "daily" | "own";
    track: StoryTrack;
    writtenAt: string | null;
    passedAt: string | null;
  };
  needsWriteUp: boolean;
  turns: { id: number; question: string; answer: string; grade: Grade; feedback: string | null }[];
  pendingQuestion: string | null;
  stopped: boolean;
  minQuestions: number;
  blockers: string[];
  lastNote?: string | null;
}
