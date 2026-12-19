/**
 * The API paths the app reads (used as SWR keys, so one path = one cached response) and the
 * writes it makes. Same endpoints as the web dashboard (frontend/lib/api.ts and its Server Actions).
 */
import type { ApiClient } from "@/api/client";
import type { DesignKind, GradedAnswer, HldCheck, OwnHldResult, StoryTrack } from "@/api/types";

const enc = encodeURIComponent;

export const paths = {
  stats: "/dsa/stats",
  due: "/dsa/due",
  weeks: "/dsa/weeks",
  problem: (ref: string) => `/dsa/problems/${enc(ref)}`,
  learnings: "/dsa/learnings",
  dsaPlan: "/dsa/plan",
  kinds: "/documents/kinds",
  reviewCards: "/review/cards",
  practice: "/review/practice",
  lessons: "/documents/lessons",
  documents: (kind: string, extra: Record<string, string> = {}) => {
    const q = new URLSearchParams({ kind, ...extra });
    return `/documents?${q.toString()}`;
  },
  document: (id: string) => `/documents/${enc(id)}`,
  bySource: (path: string) => `/documents/by-source?path=${enc(path)}`,
  checkIn: (date: string) => `/check-ins/${enc(date)}`,
  designStats: (kind: DesignKind) => `/design/${kind}/stats`,
  designProblems: (kind: DesignKind) => `/design/${kind}/problems`,
  designSessions: (kind: DesignKind) => `/design/${kind}/sessions`,
  designLearnings: (kind: DesignKind) => `/design/${kind}/learnings`,
  schedulers: "/scheduler",
  lessonGate: (date: string) => `/scheduler/gate?date=${enc(date)}`,
  ownHlds: (track: StoryTrack) => `/stories?source=own&track=${track}`,
  hldCheck: (n: number) => `/stories/${n}/check`,
  storyIdeas: (track: StoryTrack) => `/stories/ideas?track=${track}`,
  teamInbox: "/team/inbox",
  teamDecisions: "/team/decisions",
  teamNeeds: "/team/needs",
  teamMeetings: "/team/meetings",
  teamStatus: "/team/status",
} as const;

/** Writes. Each returns what the API returns; callers refresh the cached reads afterwards. */
export const writes = {
  /** Mark a lesson read today, or back to unread. */
  setLessonRead: (c: ApiClient, id: string, readAt: string | null) => c.post(`/documents/${enc(id)}/read`, { readAt }),
  /** Today: once the current set of DSA problems is solved, add the next plan day's set. */
  pullNextDayProblems: (c: ApiClient, lessonId: string) => c.post(`/documents/${enc(lessonId)}/next-problems`),
  /** Claude grades a typed recall answer (≈10–20 s); "" means "I don't know". */
  gradeCard: (c: ApiClient, code: string, answer: string) =>
    c.post<GradedAnswer>(`/review/cards/${enc(code)}/grade`, { answer }),
  startCheck: (c: ApiClient, n: number) => c.post<HldCheck>(`/stories/${n}/check/start`),
  submitWriteUp: (c: ApiClient, n: number, text: string) => c.post<HldCheck>(`/stories/${n}/check/write-up`, { text }),
  submitAnswer: (c: ApiClient, n: number, text: string) => c.post<HldCheck>(`/stories/${n}/check/answer`, { text }),
  /** A design practised elsewhere: similar-title check, review, then the first question (≈30–60 s). */
  submitOwnHld: (c: ApiClient, title: string, text: string, force: boolean, track: StoryTrack) =>
    c.post<OwnHldResult>("/stories/own", { title, text, force, track }),
  /** The student's message to the nightly team ("VETO D<n>" undoes a decision tonight). */
  sendToTeam: (c: ApiClient, text: string) => c.post("/team/inbox", { text }),
  /** The student asked for a problem's approved solution before clearing it (the screen then reveals it). */
  markSolutionShown: (c: ApiClient, lcNumber: number) => c.post(`/dsa/problems/${lcNumber}/solution/shown`),
};
