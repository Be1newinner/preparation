import type { DocumentRow, DsaAttempt, Scheduler, TeamDecision, TeamInboxItem } from "@/api/types";
import { ApiError } from "@/api/client";
import { shouldRetry } from "@/api/swr-provider";
import { addDays, daysBetween, dueLabel, relative, shortDate, todayIso } from "@/lib/dates";
import { briefFromReadme, groupGuides, guidesForKind, isAboutGuide, planNumberOf, section, type Guide } from "@/lib/design";
import { documentHeaderHtml, kindRoute, neighbours } from "@/lib/document-header";
import { attemptMarkdown, bySession, problemHref } from "@/lib/dsa";
import { firstParam, positiveInt } from "@/lib/params";
import { soonest, statusOf } from "@/lib/scheduler";
import { splitDecisions, vetoPending } from "@/lib/team";
import { shortTitle } from "@/lib/tones";

jest.mock("expo-secure-store", () => ({}));

describe("dates", () => {
  it("formats today from local date parts", () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
  it("counts and labels days", () => {
    expect(daysBetween("2026-12-14", "2026-12-17")).toBe(3);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(dueLabel("2026-12-14", "2026-12-14")).toBe("due today");
    expect(dueLabel("2026-12-13", "2026-12-14")).toBe("1 day overdue");
    expect(dueLabel("2026-12-10", "2026-12-14")).toBe("4 days overdue");
    expect(dueLabel("2026-12-15", "2026-12-14")).toBe("in 1 day");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("writes short dates by hand", () => {
    expect(shortDate("2026-12-14")).toBe("Mon, 14 Dec");
    expect(shortDate("junk")).toBe("junk");
  });
  it("says how long ago or until", () => {
    const now = Date.parse("2026-12-14T10:00:00Z");
    expect(relative("2026-12-14T10:47:00Z", now)).toBe("in 47 min");
    expect(relative("2026-12-14T07:00:00Z", now)).toBe("3 h ago");
    expect(relative("2026-12-20T10:00:00Z", now)).toBe("in 6 days");
    expect(relative(null, now)).toBe("");
    expect(relative("nope", now)).toBe("");
  });
});

describe("params", () => {
  it("reads route parameters safely", () => {
    expect(firstParam("a")).toBe("a");
    expect(firstParam(["b", "c"])).toBe("b");
    expect(firstParam("")).toBeNull();
    expect(firstParam(undefined)).toBeNull();
    expect(positiveInt("12")).toBe(12);
    expect(positiveInt(["3"])).toBe(3);
    for (const bad of ["0", "-1", "1.5", "1e3", "abc", "", "12345678901", undefined]) expect(positiveInt(bad)).toBeNull();
  });
});

describe("design", () => {
  const README = [
    "# Parking lot",
    "## The question",
    "Design a parking lot.",
    "- Source: somewhere",
    "## Module records",
    "### Module 1: Spots",
    "- **What was asked:** Model spots. Done when: tests pass",
    "### Module 2: Tickets",
    "- **What was asked:** Issue tickets Done when the gate prints one",
    "## Notes",
    "x",
  ].join("\n");

  it("cuts a section", () => {
    expect(section(README, 2, "The question")).toBe("Design a parking lot.\n- Source: somewhere");
    expect(section(README, 2, "Missing")).toBeNull();
    expect(section(README, 2, "Notes")).toBe("x");
  });

  it("builds the task brief for the module in the task", () => {
    expect(briefFromReadme(README, "Module 2 build")).toEqual({
      question: "Design a parking lot.",
      want: "Issue tickets",
      doneWhen: "the gate prints one",
    });
    expect(briefFromReadme(README, "module 1")).toEqual({ question: "Design a parking lot.", want: "Model spots.", doneWhen: "tests pass" });
    expect(briefFromReadme(README, "Review")).toEqual({ question: "Design a parking lot.", want: null, doneWhen: null });
    expect(briefFromReadme("", "Module 1")).toEqual({ question: null, want: null, doneWhen: null });
  });

  const doc = (sourcePath: string) => ({ id: sourcePath, sourcePath }) as DocumentRow;
  const docs = [doc("interviews/system-design/README.md"), doc("interviews/system-design/hld/README.md"), doc("interviews/system-design/hld/cache.md"), doc("interviews/system-design/fsd/feed.md")];

  it("picks one round's guides", () => {
    expect(guidesForKind("hld", docs).map((d) => d.id)).toEqual([docs[0]!.id, docs[1]!.id, docs[2]!.id]);
    expect(guidesForKind("lld", docs)).toHaveLength(4);
    expect(isAboutGuide("hld", docs[0]!)).toBe(true);
    expect(isAboutGuide("hld", docs[1]!)).toBe(true);
    expect(isAboutGuide("hld", docs[2]!)).toBe(false);
    expect(isAboutGuide("lld", docs[0]!)).toBe(false);
  });

  it("groups guides", () => {
    expect(planNumberOf("Plan #12 — URL shortener")).toBe(12);
    expect(planNumberOf("Caching")).toBeNull();
    const g = (id: string, planNumber: number | null, about = false) => ({ id, planNumber, about }) as Guide;
    const out = groupGuides([g("a", 3), g("b", null), g("c", 1), g("d", null, true)]);
    expect(out.walkthroughs.map((x) => x.id)).toEqual(["c", "a"]);
    expect(out.concepts.map((x) => x.id)).toEqual(["b"]);
    expect(out.about.map((x) => x.id)).toEqual(["d"]);
  });
});

describe("document header", () => {
  const lessonDoc = {
    id: "L1",
    kind: "lesson",
    title: "x",
    updatedAt: "2026-12-14T10:00:00Z",
    lesson: { number: 41, week: 6, day: 1, readAt: null },
    story: null,
  } as unknown as DocumentRow;

  it("doesn't change when a lesson is marked read", () => {
    const before = documentHeaderHtml(lessonDoc);
    const after = documentHeaderHtml({ ...lessonDoc, updatedAt: "2026-12-15T00:00:00Z", lesson: { ...lessonDoc.lesson!, readAt: "2026-12-15T00:00:00Z" } });
    expect(after).toBe(before);
    expect(before).toContain("Lesson 41 · Week 6 · Day 1");
  });

  it("escapes what it shows", () => {
    const html = documentHeaderHtml({ ...lessonDoc, kind: "<img src=x>", lesson: null });
    expect(html).not.toContain("<img");
  });

  it("finds the lessons around one (newest first)", () => {
    const list = [
      { id: "c", date: "2026-12-14", topic: "C" },
      { id: "b", date: "2026-12-13", topic: "B" },
      { id: "a", date: null, topic: "A" },
    ];
    expect(neighbours(list, "b")).toEqual({ prev: { id: "a", label: " · A" }, next: { id: "c", label: "2026-12-14 · C" } });
    expect(neighbours(list, "c").next).toBeNull();
    expect(neighbours(list, "zz")).toEqual({ prev: null, next: null });
  });

  it("routes kinds", () => {
    expect(typeof kindRoute("story")).toBe("string");
  });
});

describe("dsa", () => {
  it("links by LeetCode number, else by id", () => {
    expect(problemHref({ lcNumber: 215, id: "x" })).toBe("/dsa/215");
    expect(problemHref({ lcNumber: null, id: "a b" } as never)).toBe("/dsa/a%20b");
  });
  it("groups trials by session in order", () => {
    const a = (session: string | null) => ({ session }) as DsaAttempt;
    expect(bySession([a("s1"), a("s1"), a("s2"), a("s1")]).map((g) => [g.session, g.attempts.length])).toEqual([
      ["s1", 2],
      ["s2", 1],
      ["s1", 1],
    ]);
  });
  it("writes a trial as markdown without empty lines", () => {
    expect(attemptMarkdown({ issue: "TLE", why: null, fix: "heap", bodyMd: "" } as unknown as DsaAttempt)).toBe(
      "- *Issue/Failure Mode:* TLE\n- *How I overcame it:* heap",
    );
  });
});

describe("team", () => {
  it("finds vetoes not yet handled", () => {
    const inbox = [
      { id: 1, text: "VETO D12 and veto d3", handledAt: null },
      { id: 2, text: "VETO D4", handledAt: "x" },
    ] as TeamInboxItem[];
    expect([...vetoPending(inbox)].sort((x, y) => x - y)).toEqual([3, 12]);
  });
  it("splits decisions newest first", () => {
    const d = (number: number, state: TeamDecision["state"]) => ({ number, state }) as TeamDecision;
    const { active, past } = splitDecisions([d(1, "kept"), d(2, "active"), d(3, "unclear"), d(4, "vetoed")]);
    expect(active.map((x) => x.number)).toEqual([3, 2]);
    expect(past.map((x) => x.number)).toEqual([4, 1]);
  });
});

describe("scheduler", () => {
  const s = (extra: Partial<Scheduler>) => ({ running: false, enabled: true, state: "active", lastResult: "success", nextRun: null, ...extra }) as Scheduler;
  it("reads a timer's health", () => {
    expect(statusOf(s({ running: true }))).toEqual({ tone: "warning", label: "running" });
    expect(statusOf(s({ enabled: false }))).toEqual({ tone: "danger", label: "disabled" });
    expect(statusOf(s({ state: "failed" }))).toEqual({ tone: "danger", label: "failed" });
    expect(statusOf(s({ lastResult: "exit-code" }))).toEqual({ tone: "danger", label: "last run: exit-code" });
    expect(statusOf(s({ lastResult: null }))).toEqual({ tone: "success", label: "active" });
  });
  it("finds the soonest run", () => {
    expect(soonest([s({ nextRun: "2026-12-15T01:00:00Z" }), s({}), s({ nextRun: "2026-12-14T20:00:00Z" })])).toBe("2026-12-14T20:00:00Z");
    expect(soonest([])).toBeNull();
  });
});

test("shortTitle drops the trailing note", () => {
  expect(shortTitle("Two Sum *(hash map)*")).toBe("Two Sum");
});

describe("shouldRetry", () => {
  it("retries network and server errors only", () => {
    expect(shouldRetry(new ApiError("x", 0, "network"))).toBe(true);
    expect(shouldRetry(new ApiError("x", 503, "http"))).toBe(true);
    expect(shouldRetry(new ApiError("x", 404, "http"))).toBe(false);
    expect(shouldRetry(new ApiError("x", 401, "auth"))).toBe(false);
    expect(shouldRetry(new ApiError("x", 401, "protected"))).toBe(false);
    expect(shouldRetry(new Error("x"))).toBe(true);
  });
});
