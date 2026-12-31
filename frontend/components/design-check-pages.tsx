import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { api, orNotFound, type DocumentRow, type StoryTrack } from "@/lib/api";
import { addDays, todayIso } from "@/lib/dates";
import { ROUND } from "@/lib/rounds";
import { HldCheckView } from "@/components/hld-check";
import { OwnHldForm } from "@/components/own-hld-form";
import { ProblemTime } from "@/components/problem-time";
import { formatMinutes } from "@/lib/problem-time";
import { PageHeader, StatusBadge } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const byNumber = (a: DocumentRow, b: DocumentRow) => (a.story?.number ?? 0) - (b.story?.number ?? 0);

/** Story numbers the next lesson waits for in this round (from the lesson gate). */
async function waitedOn(track: StoryTrack) {
  const gate = await api.lessonGate(addDays(todayIso(), 1));
  return new Set(
    gate.tracks
      .find((t) => t.track === ROUND[track].gate)
      ?.open.flatMap((x) => x.match(/^Story #(\d+)/)?.[1] ?? [])
      .map(Number),
  );
}

function StoryRow({ d, track, highlight }: { d: DocumentRow; track: StoryTrack; highlight?: boolean }) {
  const s = d.story;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 border-b py-2.5 last:border-0">
      <div className="flex min-w-0 items-center gap-2">
        <span className="tabular-nums text-muted-foreground">#{s?.number}</span>
        <Link href={`/doc/${d.id}`} className="truncate font-medium hover:underline">
          {d.title}
        </Link>
        {highlight && <StatusBadge tone="warning">Next lesson</StatusBadge>}
      </div>
      <div className="flex items-center gap-2">
        {s && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {formatMinutes(s.expectedMinutes)}
            {s.timeTakenMinutes !== null && ` · took ${formatMinutes(s.timeTakenMinutes)}`}
          </span>
        )}
        {s?.status === "passed" ? (
          <StatusBadge tone="success">Passed</StatusBadge>
        ) : (
          <>
            {s?.status === "written" && <StatusBadge>Written</StatusBadge>}
            <Button
              size="sm"
              variant={highlight ? "default" : "outline"}
              nativeButton={false}
              render={<Link href={`${ROUND[track].base}/check/${s?.number}`} />}
            >
              {s?.status === "written" ? "Continue check" : "Start"}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

/** Topics waiting to become daily stories (shown once every open story is passed). */
async function BacklogCard({ track }: { track: StoryTrack }) {
  const ideas = (await api.storyIdeas(track)).filter((i) => !i.usedOn);
  if (ideas.length === 0) return null;
  return (
    <Card>
      <details className="group/backlog">
        <summary className="cursor-pointer list-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ChevronRight className="size-4 text-muted-foreground transition-transform duration-150 group-open/backlog:rotate-90" aria-hidden="true" />
              Backlog ({ideas.length})
            </CardTitle>
            <CardDescription>Future story topics. A new one is picked only after every open story is passed.</CardDescription>
          </CardHeader>
        </summary>
        <CardContent className="pt-3">
          <ul>
            {ideas.map((i) => (
              <li key={i.id} className="border-b py-2.5 text-sm last:border-0">
                {i.topic.replace(/^Frontend:\s*/, "")}
              </li>
            ))}
          </ul>
        </CardContent>
      </details>
    </Card>
  );
}

/** Stories still to learn first, optional custom log collapsed below, and learnt stories folded. */
export async function CheckList({ track }: { track: StoryTrack }) {
  const r = ROUND[track];
  const [open, passed, own, waiting] = await Promise.all([
    api.documents("story", `&status=open&track=${track}`),
    api.documents("story", `&status=passed&track=${track}`),
    api.ownHlds(track),
    waitedOn(track),
  ]);
  const learnt = passed.filter((d) => !own.some((o) => o.id === d.id));

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>To learn ({open.length})</CardTitle>
          <CardDescription>Write the core trade-off in your own words, then pass the questions.</CardDescription>
        </CardHeader>
        <CardContent>
          {open.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing open in {r.section}. New stories arrive with daily lessons.</p>
          ) : (
            <ul>
              {[...open].sort(byNumber).map((d) => (
                <StoryRow key={d.id} d={d} track={track} highlight={waiting.has(d.story?.number ?? 0)} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <OwnHldForm track={track} />

      {own.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your own {track === "fsd" ? "designs" : "HLDs"} ({own.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <ul>
              {own.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2.5 last:border-0">
                  <span className="truncate">
                    <span className="tabular-nums text-muted-foreground">#{o.number}</span> {o.title}
                  </span>
                  <span className="flex items-center gap-2">
                    {o.status === "passed" ? (
                      <StatusBadge tone="success">Passed {o.passedAt}</StatusBadge>
                    ) : (
                      <StatusBadge tone="warning">Open</StatusBadge>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={<Link href={o.status === "passed" ? `/doc/${o.id}` : `${r.base}/check/${o.number}`} />}
                    >
                      {o.status === "passed" ? "Read" : "Continue check"}
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {learnt.length > 0 && (
        <Card>
          <details className="group/learnt">
            <summary className="cursor-pointer list-none">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ChevronRight className="size-4 text-muted-foreground transition-transform duration-150 group-open/learnt:rotate-90" aria-hidden="true" />
                  Learnt ({learnt.length})
                </CardTitle>
              </CardHeader>
            </summary>
            <CardContent className="pt-3">
              <ul>
                {[...learnt].sort(byNumber).map((d) => (
                  <StoryRow key={d.id} d={d} track={track} />
                ))}
              </ul>
            </CardContent>
          </details>
        </Card>
      )}

      <BacklogCard track={track} />
    </div>
  );
}

/** One story's check. A story opened under the other round's URL is sent to its own round. */
export async function CheckDetail({ track, number }: { track: StoryTrack; number: number }) {
  const state = await orNotFound(api.hldCheck(number));
  const { story } = state;
  if (story.track !== track) redirect(`${ROUND[story.track].base}/check/${number}`);
  const r = ROUND[track];
  return (
    <>
      <PageHeader
        title={`${r.check} · #${story.number}`}
        description={
          <>
            {story.title} ·{" "}
            {story.source === "own" && (
              <>
                <StatusBadge>Custom</StatusBadge> ·{" "}
              </>
            )}
            <Link href={`/doc/${story.id}`} className="underline">
              Read story
            </Link>{" "}
            ·{" "}
            <StatusBadge tone={story.status === "passed" ? "success" : "warning"}>
              {story.status === "passed" ? "Passed" : story.status === "written" ? "Written" : "Not written"}
            </StatusBadge>
          </>
        }
      />
      <div className="mb-4">
        <ProblemTime
          item={{ kind: "story", number: story.number }}
          expected={story.expectedMinutes}
          taken={story.timeTakenMinutes}
          solved={story.status === "passed"}
        />
      </div>
      <HldCheckView key={story.number} initial={state} />
    </>
  );
}

/** All stories of one round, kept for direct URL access. */
export async function StoryList({ track }: { track: StoryTrack }) {
  const r = ROUND[track];
  const docs = [...(await api.documents("story", `&track=${track}`))].sort(byNumber);
  return (
    <>
      <PageHeader title="All stories" description={`${docs.length} ${r.section} stories.`} />
      <Card>
        <CardContent>
          <ul>
            {docs.map((d) => (
              <StoryRow key={d.id} d={d} track={track} />
            ))}
          </ul>
        </CardContent>
      </Card>
      <div className="mt-6">
        <BacklogCard track={track} />
      </div>
    </>
  );
}
