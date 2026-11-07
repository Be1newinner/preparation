import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowRight, Check, Circle } from "lucide-react";
import { api, type DocumentRow, type StoryTrack } from "@/lib/api";
import { ROUND, roundOf } from "@/lib/rounds";
import { addDays, daysBetween, INTERVIEW_TARGET, shortDate, todayIso } from "@/lib/dates";
import { PageSkeleton, StatCard, StatusBadge } from "@/components/dashboard";
import { MarkReadButton } from "@/components/mark-read-button";
import { NextProblemsButton } from "@/components/next-problems-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
  // Today's lesson, or the newest one if today's isn't built yet
  const lesson = lessons.find((l) => l.date === today) ?? lessons[0];
  const isToday = lesson?.date === today;
  // The newest set of problems: the lesson's own (1), or the next day's pulled in once a set was solved
  const batch = Math.max(1, ...(lesson?.problems.map((p) => p.batch) ?? []));
  const currentSet = lesson?.problems.filter((p) => p.batch === batch) ?? [];
  const earlier = lesson?.problems.filter((p) => p.batch < batch) ?? [];
  const required = currentSet.filter((p) => !p.optional);
  const optional = currentSet.filter((p) => p.optional);
  const dsaDone = required.length > 0 && required.every((p) => p.done);
  const nextProblem = required.find((p) => !p.done) ?? optional.find((p) => !p.done);
  const cardsDue = cards.filter((c) => !c.holdNote && c.nextDue !== null && c.nextDue <= today).length;
  // Per round (backend HLD, frontend SD): the story the next lesson waits for, else the oldest one not passed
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
      title: story ? `Pass one ${r.check}` : r.check,
      detail: story ? `${r.title} · #${story.story?.number} ${story.title}` : `Every ${r.title.toLowerCase()} story is learnt`,
      done: !story,
      action: story && {
        label: story.story?.status === "written" ? "Continue check" : "Start check",
        href: `${r.base}/check/${story.story?.number}`,
      },
      extra: (
        <Link href={`${r.base}/check`} className="text-sm underline">
          or bring {track === "fsd" ? "a frontend design" : "an HLD"} you practised elsewhere
        </Link>
      ),
    };
  };
  const coldPct = stats.gotItColdRate === null ? "—" : `${Math.round(stats.gotItColdRate * 100)}%`;

  const steps: Step[] = [
    {
      title: isToday ? "Read today's lesson" : "Today's lesson isn't built yet: read the latest one",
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
              <span className="text-xs text-muted-foreground">Solved earlier today:</span>
              <ProblemChips problems={earlier} />
            </div>
          )}
          {optional.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">If you have time:</span>
              <ProblemChips problems={optional} />
            </div>
          )}
        </div>
      ),
      done: dsaDone,
      action: nextProblem && { label: `Go to LC ${nextProblem.lcNumber}`, href: `/dsa/${nextProblem.lcNumber}` },
      // Only once every required problem of the current set is solved
      extra: lesson && dsaDone && <NextProblemsButton lessonId={lesson.id} />,
    },
    lldStep(lld),
    {
      title: "Practise recall cards",
      detail: cardsDue
        ? `${practice.graded} of ${practice.goal} today · ${cardsDue} due · Claude grades your answers`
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
        <p className="mt-1 text-sm text-muted-foreground">
          {doneCount === steps.length
            ? "All done for today 🎉"
            : `${doneCount} of ${steps.length} done · ${daysBetween(today, INTERVIEW_TARGET)} days to interviews`}
        </p>
      </div>

      <Card>
        <CardContent>
          <ol className="flex flex-col">
            {steps.map((s, i) => (
              <li
                key={s.title}
                className={cn(
                  "flex items-start gap-4 rounded-lg border-b px-3 py-4 last:border-0",
                  i === next && "border-transparent bg-primary/5 ring-2 ring-primary/30",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border text-sm tabular-nums",
                    s.done && "border-transparent bg-success/15 text-success",
                    i === next && "border-transparent bg-primary text-primary-foreground",
                  )}
                >
                  {s.done ? <Check className="size-4" /> : i + 1}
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
                      {s.action.label} {i === next && <ArrowRight data-icon="inline-end" />}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link href="/dsa/plan" className="rounded-xl transition-shadow hover:ring-2 hover:ring-primary/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <StatCard
            label="DSA solved"
            value={`${stats.solved} / ${stats.planTotal}`}
            hint={<Progress value={(stats.solved / stats.planTotal) * 100} />}
          />
        </Link>
        <Link href="/dsa/learnings" className="rounded-xl transition-shadow hover:ring-2 hover:ring-primary/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <StatCard label="Got it cold" value={coldPct} hint="solved without a hint, first try" />
        </Link>
        <Link href="/dsa#due" className="rounded-xl transition-shadow hover:ring-2 hover:ring-primary/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <StatCard label="Re-solves waiting" value={due.length} hint="the lesson picks at most 2 a day" />
        </Link>
        <Link href="/hld/check" className="rounded-xl transition-shadow hover:ring-2 hover:ring-primary/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <StatCard
            label="Stories to learn"
            value={openStories.length}
            hint={`${openStories.filter((d) => roundOf(d.story?.track) === "hld").length} HLD · ${openStories.filter((d) => roundOf(d.story?.track) === "fsd").length} frontend SD`}
          />
        </Link>
      </div>
    </div>
  );
}

/** The LLD class is open while its latest module session has no verdict yet (same rule as the lesson gate). */
function lldStep(lld: DesignStats): Step {
  const s = lld.latestSession;
  const next = lld.inProgress[0] ?? lld.nextPlanned;
  const nextLabel = next ? `next up: #${next.number} ${next.name}` : "nothing planned";
  if (s && (s.verdict === "pending" || s.verdict === "skipped")) {
    return {
      title: "Build the LLD module",
      detail: (
        <div className="flex flex-col gap-0.5">
          <span>{`${s.project ? `${s.project} · ` : ""}${s.task}`}</span>
          <span className="text-xs">
            {s.verdict === "skipped" ? "Skipped last time · " : ""}Share your code with Claude to get a verdict
          </span>
        </div>
      ),
      done: false,
      action: { label: "See the task", href: "/lld/tracker#task" },
    };
  }
  return {
    title: "LLD module",
    detail: s ? `Latest: ${s.project ?? s.task} · ${s.verdict} · ${nextLabel}` : `No module started · ${nextLabel}`,
    done: true,
    extra: (
      <Link href="/lld/plan" className="text-sm underline">
        LLD plan
      </Link>
    ),
  };
}

function ProblemChips({ problems }: { problems: { lcNumber: number; role: string; title: string | null; done: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {problems.map((p) => (
        <Link key={p.lcNumber} href={`/dsa/${p.lcNumber}`}>
          <StatusBadge tone={p.done ? "success" : "neutral"} className="h-6 gap-1 px-2 text-sm">
            {p.done ? <Check className="size-3.5" /> : <Circle className="size-3.5" />}
            {p.role === "resolve" ? "Re-solve " : ""}LC {p.lcNumber}
            {p.title && <span className="hidden font-normal text-muted-foreground sm:inline"> {p.title}</span>}
          </StatusBadge>
        </Link>
      ))}
    </div>
  );
}
