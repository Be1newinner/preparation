import type { DesignStats, DocumentRow, DsaStats, LessonGate, LessonProblem, LessonRow, ReviewCard } from "@/api/types";
import { buildToday, dueCards, storyFor, type TodayInput } from "@/lib/today";

const TODAY = "2026-12-14";

const problem = (lcNumber: number, extra: Partial<LessonProblem> = {}): LessonProblem => ({
  lcNumber,
  role: "new",
  optional: false,
  batch: 1,
  title: null,
  done: false,
  ...extra,
});

const lesson = (extra: Partial<LessonRow> = {}): LessonRow => ({
  id: "L-41",
  number: 41,
  date: TODAY,
  title: "Lesson 41",
  weekday: "Mon",
  week: 6,
  day: 1,
  topic: "Heaps",
  tasksTotal: 0,
  tasksDone: 0,
  checkInDone: false,
  readAt: null,
  checkIn: null,
  problems: [problem(215), problem(347), problem(23, { optional: true })],
  ...extra,
});

const story = (number: number, track: "hld" | "fsd", status = "unseen"): DocumentRow =>
  ({ id: `S${number}`, kind: "story", title: `Story ${number}`, story: { number, track, status, shownCount: 0 } }) as unknown as DocumentRow;

const card = (code: string, nextDue: string | null, holdNote: string | null = null) =>
  ({ code, nextDue, holdNote }) as ReviewCard;

const lld = (extra: Partial<DesignStats> = {}): DesignStats => ({
  problems: 0,
  byStatus: {},
  sessions: 0,
  byVerdict: {},
  avgScore: null,
  inProgress: [],
  nextPlanned: null,
  latestSession: null,
  ...extra,
});

const gate = (open: { HLD?: string[]; SD?: string[] } = {}): LessonGate => ({
  date: TODAY,
  ready: false,
  reason: "",
  previousLesson: null,
  tracks: [
    { track: "HLD", over: false, open: open.HLD ?? [], done: [] },
    { track: "SD", over: false, open: open.SD ?? [], done: [] },
  ],
});

const input = (extra: Partial<TodayInput> = {}): TodayInput => ({
  today: TODAY,
  stats: { gotItColdRate: 0.456 } as DsaStats,
  lessons: [lesson()],
  openStories: [],
  cards: [],
  gate: gate(),
  practice: { date: TODAY, graded: 0, goal: 10 },
  lld: lld(),
  ...extra,
});

const step = (m: ReturnType<typeof buildToday>, id: string) => m.steps.find((s) => s.id === id)!;

describe("buildToday", () => {
  it("lists the seven steps in order and points at the first one left", () => {
    const m = buildToday(input());
    expect(m.steps.map((s) => s.id)).toEqual(["lesson", "dsa", "lld", "recall", "hld", "fsd", "checkin"]);
    expect(m.next).toBe(0);
    expect(m.isToday).toBe(true);
    expect(step(m, "lesson").action).toEqual({ label: "Open lesson", href: "/doc/L-41" });
    expect(m.coldPct).toBe("46%");
  });

  it("counts the required DSA problems and opens the next unsolved one", () => {
    const m = buildToday(input({ lessons: [lesson({ problems: [problem(215, { done: true }), problem(347), problem(23, { optional: true })] })] }));
    const dsa = step(m, "dsa");
    expect(dsa.title).toBe("Solve 2 DSA problems");
    expect(dsa.done).toBe(false);
    expect(dsa.action).toEqual({ label: "Open LC 347", href: "/dsa/347" });
  });

  it("is done once the required problems are, and offers the optional one", () => {
    const m = buildToday(input({ lessons: [lesson({ problems: [problem(215, { done: true }), problem(23, { optional: true })] })] }));
    expect(step(m, "dsa").done).toBe(true);
    expect(step(m, "dsa").title).toBe("Solve 1 DSA problem");
    expect(step(m, "dsa").action?.href).toBe("/dsa/23");
  });

  it("shows the next day's set once it has been pulled in", () => {
    const m = buildToday(
      input({ lessons: [lesson({ problems: [problem(215, { done: true }), problem(347, { done: true }), problem(1, { batch: 2 })] })] }),
    );
    expect(m.dsa.batch).toBe(2);
    expect(m.dsa.earlier.map((p) => p.lcNumber)).toEqual([215, 347]);
    expect(step(m, "dsa").title).toBe("Solve 1 DSA problem (next day's set)");
  });

  it("never calls an empty set done", () => {
    const m = buildToday(input({ lessons: [lesson({ problems: [] })] }));
    expect(step(m, "dsa").done).toBe(false);
    expect(step(m, "dsa").action).toBeNull();
  });

  it("falls back to the latest lesson, and copes with none", () => {
    const old = buildToday(input({ lessons: [lesson({ date: "2026-12-12", readAt: "x" })] }));
    expect(old.isToday).toBe(false);
    expect(step(old, "lesson").title).toBe("Read latest lesson");
    expect(step(old, "lesson").done).toBe(true);

    const none = buildToday(input({ lessons: [] }));
    expect(none.lesson).toBeNull();
    expect(step(none, "lesson").detail).toBe("No lesson yet");
    expect(step(none, "lesson").action).toBeNull();
  });

  it("counts recall as done with no cards due or the goal met", () => {
    const cards = [card("A", TODAY), card("B", "2026-12-01"), card("C", "2026-12-20"), card("D", TODAY, "on hold"), card("E", null)];
    expect(dueCards(cards, TODAY).map((c) => c.code)).toEqual(["A", "B"]);
    const m = buildToday(input({ cards, practice: { date: TODAY, graded: 3, goal: 10 } }));
    expect(step(m, "recall")).toMatchObject({ done: false, detail: "3 of 10 today · 2 due", action: { label: "Keep going", href: "/practice" } });
    expect(step(buildToday(input({ cards, practice: { date: TODAY, graded: 10, goal: 10 } })), "recall").done).toBe(true);
    expect(step(buildToday(input()), "recall")).toMatchObject({ done: true, detail: "No cards due", action: null });
  });

  it("picks the story the next lesson waits for, in the right round", () => {
    const openStories = [story(3, "hld"), story(7, "hld", "written"), story(5, "fsd")];
    const m = buildToday(input({ openStories, gate: gate({ HLD: ["Story #7 — Rate limiter"] }) }));
    expect(step(m, "hld")).toMatchObject({ title: "Pass HLD check", done: false, action: { label: "Continue check", href: "/check/7" } });
    expect(step(m, "fsd")).toMatchObject({ title: "Pass SD check", action: { label: "Start check", href: "/check/5" } });
  });

  it("marks a round done when no story is open", () => {
    const m = buildToday(input({ openStories: [story(3, "hld")] }));
    expect(step(m, "fsd")).toMatchObject({ done: true, detail: "All Frontend SD stories learnt", action: null });
  });

  it("asks for the LLD build when today's module is pending", () => {
    const m = buildToday(input({ lld: lld({ latestSession: { verdict: "pending", task: "Module 2", project: "Parking lot" } as DesignStats["latestSession"] }) }));
    expect(step(m, "lld")).toMatchObject({ done: false, action: { href: "/design/lld/sessions" } });
    expect(step(m, "lld").detail).toContain("Parking lot · Module 2");
  });

  it("shows no percent before any cold solve", () => {
    expect(buildToday(input({ stats: { gotItColdRate: null } as DsaStats })).coldPct).toBe("—");
  });

  it("reports all done", () => {
    const m = buildToday(
      input({
        lessons: [lesson({ readAt: "x", checkInDone: true, problems: [problem(1, { done: true })] })],
      }),
    );
    expect(m.next).toBe(-1);
    expect(m.doneCount).toBe(7);
  });
});

test("storyFor takes the lowest number when nothing is waited on", () => {
  expect(storyFor("hld", [story(9, "hld"), story(4, "hld")], undefined)?.story?.number).toBe(4);
  expect(storyFor("fsd", [story(9, "hld")], undefined)).toBeUndefined();
});
