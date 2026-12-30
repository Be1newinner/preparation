import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowRight, Check, Circle } from "lucide-react";
import { api, type DocumentRow, type LessonRow, type StoryTrack } from "@/lib/api";
import { ROUND, roundOf } from "@/lib/rounds";
import { addDays, daysBetween, INTERVIEW_TARGET, istStamp, shortDate, todayIso } from "@/lib/dates";
import { PageSkeleton, StatusBadge } from "@/components/dashboard";
import { AutoNextProblems } from "@/components/auto-next-problems";
import { MarkReadButton } from "@/components/mark-read-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DesignStats } from "@/lib/api";

export default function TodayPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Today />
    </Suspense>
  );
}

type Step = {
  title: string;
  detail?: ReactNode;
  done: boolean;
  action?: { label: string; href: string };
  /** Shown even once the step is done (e.g. "Mark unread"). */
  extra?: ReactNode;
};

async function Today() {
  const today = todayIso();
  const [stats, due, lessons, openStories, cards, gate, practice, lld] = await Promise.all([
    api.stats(),
    api.due(),
    api.lessons(),
    api.documents("story", "&status=open"),
    api.reviewCards(),
    api.lessonGate(addDays(today, 1)),
    api.practice(),
    api.designStats("lld"),
  ]);

  const lesson = lessons.find((l) => l.date === today) ?? lessons[0];
  const isToday = lesson?.date === today;
  const batch = Math.max(1, ...(lesson?.problems.map((p) => p.batch) ?? []));
  const currentSet = lesson?.problems.filter((p) => p.batch === batch) ?? [];
  const earlier = lesson?.problems.filter((p) => p.batch < batch) ?? [];
  const required = currentSet.filter((p) => !p.optional);
  const optional = currentSet.filter((p) => p.optional);
  const dsaDone = required.length > 0 && required.every((p) => p.done);
  const nextProblem = required.find((p) => !p.done) ?? optional.find((p) => !p.done);
  const cardsDue = cards.filter((c) => !c.holdNote && c.nextDue !== null && c.nextDue <= today).length;

  const byNumber = (a: DocumentRow, b: DocumentRow) => (a.story?.number ?? 0) - (b.story?.number ?? 0);
  const storyFor = (track: StoryTrack) => {
    const waitedOn = gate.tracks
      .find((t) => t.track === ROUND[track].gate)
      ?.open.flatMap((x) => x.match(/^Story #(\d+)/)?.[1] ?? [])
      .map(Number);
    const open = openStories.filter((d) => roundOf(d.story?.track) === track);
    return open.find((d) => waitedOn?.includes(d.story?.number ?? 0)) ?? [...open].sort(byNumber)[0];
  };

  const checkStep = (track: StoryTrack): Step => {
    const r = ROUND[track];
    const story = storyFor(track);
    return {
      title: story ? `Pass ${r.check}` : r.check,
      detail: story ? `#${story.story?.number} ${story.title}` : `All ${r.section} stories learnt`,
      done: !story,
      action: story && {
        label: story.story?.status === "written" ? "Continue check" : "Start check",
        href: `${r.base}/check/${story.story?.number}`,
      },
    };
  };

  const coldPct = stats.gotItColdRate === null ? "—" : `${Math.round(stats.gotItColdRate * 100)}%`;

  const steps: Step[] = [
    {
      title: isToday ? "Read today's lesson" : "Read latest lesson",
      detail: lesson && `Lesson ${lesson.number} · ${lesson.topic || lesson.title}`,
      done: !!lesson?.readAt,
      action: lesson && { label: "Open lesson", href: `/doc/${lesson.id}` },
      extra: lesson && <MarkReadButton id={lesson.id} read={!!lesson.readAt} />,
    },
    {
      title: `Solve ${required.length} DSA problem${required.length === 1 ? "" : "s"}${batch > 1 ? " (next day's set)" : ""}`,
      detail: (
        <div className="flex flex-col gap-1.5">
          <ProblemChips problems={required} />
          {earlier.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Earlier today:</span>
              <ProblemChips problems={earlier} />
            </div>
          )}
          {optional.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Optional:</span>
              <ProblemChips problems={optional} />
            </div>
          )}
        </div>
      ),
      done: dsaDone,
      action: nextProblem && { label: `Open LC ${nextProblem.lcNumber}`, href: `/dsa/${nextProblem.lcNumber}` },
      extra: lesson && dsaDone && <AutoNextProblems key={batch} lessonId={lesson.id} />,
    },
    lldStep(lld),
    {
      title: "Practise recall",
      detail: cardsDue
        ? `${practice.graded} of ${practice.goal} today · ${cardsDue} due`
        : "No cards due",
      done: cardsDue === 0 || practice.graded >= practice.goal,
      action: cardsDue ? { label: practice.graded ? "Keep going" : "Start", href: "/review/practice" } : undefined,
    },
    checkStep("hld"),
    checkStep("fsd"),
    {
      title: "Check in tonight",
      detail: (
        <>
          Run <code className="rounded bg-muted px-1">/day-review</code> in the terminal
        </>
      ),
      done: !!lesson?.checkInDone,
    },
  ];

  const next = steps.findIndex((s) => !s.done);
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{shortDate(today)}</h1>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground tabular-nums">
          <span className="font-medium text-foreground">
            {doneCount === steps.length ? "All done for today" : `${doneCount} of ${steps.length} done`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{daysBetween(today, INTERVIEW_TARGET)} days to interviews</span>
          <span aria-hidden="true">·</span>
          <Link href="/dsa" className="hover:text-foreground hover:underline underline-offset-4">
            DSA {stats.solved}/{stats.planTotal} ({coldPct} cold)
          </Link>
          {due.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <Link href="/dsa#due" className="hover:text-foreground hover:underline underline-offset-4">
                {due.length} re-solve{due.length === 1 ? "" : "s"} due
              </Link>
            </>
          )}
          <span aria-hidden="true">·</span>
          <Link href="/hld/check" className="hover:text-foreground hover:underline underline-offset-4">
            {openStories.length} stories open
          </Link>
        </p>
      </div>

      <ol className="divide-y rounded-xl border bg-card">
        {steps.map((s, i) => (
          <li
            key={s.title}
            className={cn(
              "flex items-start gap-4 px-4 py-4 first:rounded-t-xl last:rounded-b-xl",
              i === next && "bg-muted/40",
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border text-sm tabular-nums",
                s.done && "border-transparent bg-success/15 text-success",
                i === next && "border-transparent bg-primary text-primary-foreground",
              )}
            >
              {s.done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
            </span>
            <div className={cn("flex min-w-0 flex-1 flex-col gap-1", s.done && "opacity-60")}>
              <span className={cn("font-medium", s.done && "line-through")}>{s.title}</span>
              {s.detail && <div className="text-sm text-muted-foreground">{s.detail}</div>}
            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-2">
              {s.extra}
              {s.action && !s.done && (
                <Button
                  size="sm"
                  variant={i === next ? "default" : "outline"}
                  nativeButton={false}
                  render={<Link href={s.action.href} />}
                >
                  {s.action.label} {i === next && <ArrowRight data-icon="inline-end" aria-hidden="true" />}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The LLD class is open while its latest module session has no verdict yet (same rule as the lesson gate). */
function lldStep(lld: DesignStats): Step {
  const s = lld.latestSession;
  const next = lld.inProgress[0] ?? lld.nextPlanned;
  const nextLabel = next ? `next: #${next.number} ${next.name}` : "none planned";
  if (s && (s.verdict === "pending" || s.verdict === "skipped")) {
    return {
      title: "Build LLD module",
      detail: (
        <div className="flex flex-col gap-0.5">
          <span>{`${s.project ? `${s.project} · ` : ""}${s.task}`}</span>
          <span className="text-xs">
            {s.verdict === "skipped" ? "Carried over · " : ""}Share your code with Claude for review
          </span>
        </div>
      ),
      done: false,
      action: { label: "Open task", href: "/lld/tracker#task" },
    };
  }
  return {
    title: "LLD module",
    detail: s ? `Latest: ${s.project ?? s.task} · ${s.verdict} · ${nextLabel}` : `No module started · ${nextLabel}`,
    done: true,
  };
}

function ProblemChips({ problems }: { problems: LessonRow["problems"] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {problems.map((p) => (
        <Link key={p.lcNumber} href={`/dsa/${p.lcNumber}`}>
          <StatusBadge tone={p.done ? "success" : "neutral"} className="h-6 gap-1 px-2 text-sm">
            {p.done ? <Check className="size-3.5" aria-hidden="true" /> : <Circle className="size-3.5" aria-hidden="true" />}
            {p.role === "resolve" ? "Re-solve " : ""}LC {p.lcNumber}
            {p.title && <span className="hidden font-normal text-muted-foreground sm:inline"> {p.title}</span>}
            {p.lastUpdated && (
              <time dateTime={p.lastUpdated} className="text-xs font-normal text-muted-foreground tabular-nums">
                {istStamp(p.lastUpdated)}
              </time>
            )}
          </StatusBadge>
        </Link>
      ))}
    </div>
  );
}
