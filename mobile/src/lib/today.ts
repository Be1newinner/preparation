import type {
  DesignStats,
  DocumentRow,
  DsaStats,
  LessonGate,
  LessonProblem,
  LessonRow,
  PracticeProgress,
  ReviewCard,
  StoryTrack,
} from "@/api/types";
import { ROUND, roundOf, waitedOnStories } from "@/lib/rounds";

/**
 * The Today page's checklist (frontend/app/page.tsx), as plain data so it can be tested:
 * lesson → DSA set → LLD module → recall → HLD check → SD check → evening check-in.
 */

export type StepId = "lesson" | "dsa" | "lld" | "recall" | "hld" | "fsd" | "checkin";

export interface Step {
  id: StepId;
  title: string;
  detail: string | null;
  done: boolean;
  /** The screen the step's button opens (an app route). */
  action: { label: string; href: string } | null;
}

export interface TodayInput {
  today: string;
  stats: DsaStats;
  lessons: LessonRow[];
  openStories: DocumentRow[];
  cards: ReviewCard[];
  gate: LessonGate;
  practice: PracticeProgress;
  lld: DesignStats;
}

export interface TodayModel {
  steps: Step[];
  /** Index of the first step not done, -1 when all are. */
  next: number;
  doneCount: number;
  lesson: LessonRow | null;
  isToday: boolean;
  /** The DSA set on screen: the highest batch pulled in today. */
  dsa: { batch: number; required: LessonProblem[]; optional: LessonProblem[]; earlier: LessonProblem[]; allDone: boolean };
  coldPct: string;
}

/** Cards due on `today` that aren't on hold (the API sorts due work first). */
export const dueCards = (cards: ReviewCard[], today: string) =>
  cards.filter((c) => !c.holdNote && c.nextDue !== null && c.nextDue <= today);

const byStoryNumber = (a: DocumentRow, b: DocumentRow) => (a.story?.number ?? 0) - (b.story?.number ?? 0);

/** The open story to check next in a round: one the next lesson waits for, else the lowest number. */
export function storyFor(track: StoryTrack, openStories: DocumentRow[], gate: LessonGate | undefined): DocumentRow | undefined {
  const waited = waitedOnStories(gate, track);
  const open = openStories.filter((d) => roundOf(d.story?.track) === track);
  return open.find((d) => waited.has(d.story?.number ?? 0)) ?? [...open].sort(byStoryNumber)[0];
}

function lldStep(lld: DesignStats): Step {
  const s = lld.latestSession;
  const next = lld.inProgress[0] ?? lld.nextPlanned;
  const nextLabel = next ? `next: #${next.number} ${next.name}` : "none planned";
  if (s && (s.verdict === "pending" || s.verdict === "skipped")) {
    return {
      id: "lld",
      title: "Build LLD module",
      detail: `${s.project ? `${s.project} · ` : ""}${s.task}\n${s.verdict === "skipped" ? "Carried over · " : ""}Share your code with Claude for review`,
      done: false,
      action: { label: "Open task", href: "/design/lld/sessions" },
    };
  }
  return {
    id: "lld",
    title: "LLD module",
    detail: s ? `Latest: ${s.project ?? s.task} · ${s.verdict} · ${nextLabel}` : `No module started · ${nextLabel}`,
    done: true,
    action: null,
  };
}

export function buildToday({ today, stats, lessons, openStories, cards, gate, practice, lld }: TodayInput): TodayModel {
  const lesson = lessons.find((l) => l.date === today) ?? lessons[0] ?? null;
  const isToday = lesson?.date === today;
  const problems = lesson?.problems ?? [];
  const batch = Math.max(1, ...problems.map((p) => p.batch));
  const currentSet = problems.filter((p) => p.batch === batch);
  const earlier = problems.filter((p) => p.batch < batch);
  const required = currentSet.filter((p) => !p.optional);
  const optional = currentSet.filter((p) => p.optional);
  const allDone = required.length > 0 && required.every((p) => p.done);
  const nextProblem = required.find((p) => !p.done) ?? optional.find((p) => !p.done);
  const cardsDue = dueCards(cards, today).length;

  const checkStep = (track: StoryTrack): Step => {
    const r = ROUND[track];
    const story = storyFor(track, openStories, gate);
    const n = story?.story?.number;
    return {
      id: track,
      title: story ? `Pass ${r.check}` : r.check,
      detail: story ? `#${n ?? "?"} ${story.title}` : `All ${r.section} stories learnt`,
      done: !story,
      action:
        story && n != null
          ? { label: story.story?.status === "written" ? "Continue check" : "Start check", href: `/check/${n}` }
          : null,
    };
  };

  const steps: Step[] = [
    {
      id: "lesson",
      title: isToday ? "Read today's lesson" : "Read latest lesson",
      detail: lesson ? `Lesson ${lesson.number} · ${lesson.topic || lesson.title}` : "No lesson yet",
      done: !!lesson?.readAt,
      action: lesson ? { label: "Open lesson", href: `/doc/${encodeURIComponent(lesson.id)}` } : null,
    },
    {
      id: "dsa",
      title: `Solve ${required.length} DSA problem${required.length === 1 ? "" : "s"}${batch > 1 ? " (next day's set)" : ""}`,
      detail: null,
      done: allDone,
      action: nextProblem ? { label: `Open LC ${nextProblem.lcNumber}`, href: `/dsa/${nextProblem.lcNumber}` } : null,
    },
    lldStep(lld),
    {
      id: "recall",
      title: "Practise recall",
      detail: cardsDue ? `${practice.graded} of ${practice.goal} today · ${cardsDue} due` : "No cards due",
      done: cardsDue === 0 || practice.graded >= practice.goal,
      action: cardsDue ? { label: practice.graded ? "Keep going" : "Start", href: "/practice" } : null,
    },
    checkStep("hld"),
    checkStep("fsd"),
    {
      id: "checkin",
      title: "Check in tonight",
      detail: "Run /day-review in the terminal",
      done: !!lesson?.checkInDone,
      action: null,
    },
  ];

  return {
    steps,
    next: steps.findIndex((s) => !s.done),
    doneCount: steps.filter((s) => s.done).length,
    lesson,
    isToday,
    dsa: { batch, required, optional, earlier, allDone },
    coldPct: stats.gotItColdRate === null ? "—" : `${Math.round(stats.gotItColdRate * 100)}%`,
  };
}
