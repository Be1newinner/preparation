import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, Circle, Layers, ListChecks } from "lucide-react";
import { api } from "@/lib/api";
import { daysBetween, dueLabel, INTERVIEW_TARGET, shortDate, todayIso } from "@/lib/dates";
import { PageSkeleton, StatCard, StatusBadge } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export default function OverviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const [stats, due, lessons, skippedDocs, cards] = await Promise.all([
    api.stats(),
    api.due(),
    api.lessons(),
    api.documents("story", "&status=skipped"),
    api.reviewCards(),
  ]);
  const today = todayIso();
  // Today's lesson, or the newest one if today's isn't built yet
  const lesson = lessons.find((l) => l.date === today) ?? lessons[0];
  const isToday = lesson?.date === today;
  const required = lesson?.problems.filter((p) => !p.optional) ?? [];
  const optional = lesson?.problems.filter((p) => p.optional) ?? [];
  const cardsDue = cards.filter((c) => !c.holdNote && c.nextDue !== null && c.nextDue <= today).length;
  // The daily story repeats the oldest skipped one
  const skipped = [...skippedDocs].sort((a, b) => (a.story?.number ?? 0) - (b.story?.number ?? 0));
  const daysLeft = daysBetween(today, INTERVIEW_TARGET);
  const coldPct = stats.gotItColdRate === null ? "—" : `${Math.round(stats.gotItColdRate * 100)}%`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{shortDate(today)}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {daysLeft} days to interviews (Apr 2027) · {stats.solved} / {stats.planTotal} DSA problems solved
          </p>
        </div>
      </div>

      {/* 1. What to do today */}
      {lesson && (
        <Card className="ring-2 ring-primary/20">
          <CardHeader>
            <CardDescription>
              {isToday ? "Today's lesson" : `Latest lesson (${lesson.date}): today's isn't built yet`} · Lesson{" "}
              {lesson.number}
              {lesson.week ? ` · Week ${lesson.week}` : ""}
              {lesson.day ? `, Day ${lesson.day}` : ""}
            </CardDescription>
            <CardTitle className="text-xl">{lesson.topic || lesson.title}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {lesson.problems.length > 0 && (
              <div className="flex flex-col gap-2">
                {[
                  ["DSA today", required],
                  ["If you have time", optional],
                ].map(([label, list]) =>
                  (list as typeof required).length ? (
                    <div key={label as string} className="flex flex-wrap items-center gap-1.5">
                      <span className="w-28 shrink-0 text-xs text-muted-foreground">{label as string}</span>
                      {(list as typeof required).map((p) => (
                        <Link key={p.lcNumber} href={`/dsa/${p.lcNumber}`}>
                          <StatusBadge tone={p.done ? "success" : "neutral"} className="h-6 gap-1 px-2 text-sm">
                            {p.done ? <Check className="size-3.5" /> : <Circle className="size-3.5" />}
                            {p.role === "resolve" ? "Re-solve " : ""}LC {p.lcNumber}
                            {p.title && (
                              <span className="hidden font-normal text-muted-foreground sm:inline"> {p.title}</span>
                            )}
                          </StatusBadge>
                        </Link>
                      ))}
                    </div>
                  ) : null,
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button nativeButton={false} render={<Link href={`/doc/${lesson.id}`} />}>
                Open the lesson <ArrowRight data-icon="inline-end" />
              </Button>
              <Button variant="outline" nativeButton={false} render={<Link href="/review" />}>
                <Layers data-icon="inline-start" /> Recall cards ({cardsDue} due)
              </Button>
              <span className="text-sm text-muted-foreground">
                {lesson.checkInDone ? (
                  "✅ Check-in done"
                ) : (
                  <>
                    🌙 Tonight: run <code className="rounded bg-muted px-1">/day-review</code> to check in
                  </>
                )}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 2. Where things stand */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="DSA solved"
          value={`${stats.solved} / ${stats.planTotal}`}
          hint={<Progress value={(stats.solved / stats.planTotal) * 100} />}
        />
        <StatCard label="Got it cold" value={coldPct} hint="solved without a hint, first try" />
        <StatCard label="Re-solve backlog" value={due.length} hint="the lesson picks at most 2 a day" />
        <StatCard label="Stories to write up" value={skipped.length} hint="⏳ learnt only once written" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Plan progress</CardTitle>
            <CardDescription>
              {stats.upNext ? (
                <>
                  Next new problem in plan order:{" "}
                  <Link
                    href={`/dsa/${stats.upNext.lcNumber ?? stats.upNext.id}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {stats.upNext.lcNumber && `LC ${stats.upNext.lcNumber} `}
                    {stats.upNext.title}
                  </Link>{" "}
                  (Week {stats.upNext.week}, Day {stats.upNext.day})
                </>
              ) : (
                "Every problem in the tracker is cleared."
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {stats.weeks.map((w) => (
              <div key={w.week} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-sm">
                  <span>
                    Week {w.week}: {w.title}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {w.cleared} / {w.total}
                  </span>
                </div>
                <Progress value={(w.cleared / w.total) * 100} />
              </div>
            ))}
            <Button variant="ghost" size="sm" className="self-start" nativeButton={false} render={<Link href="/dsa" />}>
              <ListChecks data-icon="inline-start" /> Open the tracker
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Re-solve backlog ({due.length})</CardTitle>
            <CardDescription>
              In the order the lesson will pick them: never re-solved first, then the oldest
            </CardDescription>
          </CardHeader>
          <CardContent>
            {due.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing due. 🎉</p>
            ) : (
              <ul className="divide-y">
                {due.slice(0, 6).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                    <Link href={`/dsa/${p.lcNumber ?? p.id}`} className="truncate hover:underline">
                      LC {p.lcNumber} {p.title}
                    </Link>
                    <span className="flex shrink-0 gap-1.5">
                      {p.resolves > 0 && <StatusBadge tone="warning">{p.resolves}× tried</StatusBadge>}
                      <StatusBadge tone={p.due < today ? "danger" : "neutral"}>{dueLabel(p.due, today)}</StatusBadge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {due.length > 6 && (
              <Link
                href="/dsa#due"
                className="mt-2 block text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                All {due.length} →
              </Link>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>System design stories waiting for your write-up</CardTitle>
            <CardDescription>
              The oldest one comes back in tomorrow&apos;s lesson until you write it in your own words
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-x-6 sm:grid-cols-2">
              {skipped.slice(0, 6).map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 border-b py-2">
                  <Link href={`/doc/${d.id}`} className="truncate hover:underline">
                    {d.title}
                  </Link>
                  <StatusBadge tone={(d.story?.shownCount ?? 0) >= 3 ? "warning" : "neutral"}>
                    shown {d.story?.shownCount ?? 0}×
                  </StatusBadge>
                </li>
              ))}
            </ul>
            {skipped.length > 6 && (
              <Link
                href="/library/story"
                className="mt-2 block text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                All {skipped.length} →
              </Link>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
