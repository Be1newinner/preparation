import Link from "next/link";
import { redirect } from "next/navigation";
import { api, orNotFound, type DocumentRow, type StoryTrack } from "@/lib/api";
import { addDays, todayIso } from "@/lib/dates";
import { ROUND } from "@/lib/rounds";
import { HldCheckView } from "@/components/hld-check";
import { OwnHldForm } from "@/components/own-hld-form";
import { PageHeader, StatusBadge } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/**
 * The check pages of the two design rounds: HLD (backend, /hld/…) and frontend system design
 * (/fsd/…). Same flow (write it up, then Claude asks and grades), each round's own stories.
 */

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
    <li className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0">
      <div className="flex min-w-0 items-center gap-2">
        <span className="tabular-nums text-muted-foreground">#{s?.number}</span>
        <span className="truncate">{d.title}</span>
        {highlight && <StatusBadge tone="warning">next lesson waits for this</StatusBadge>}
      </div>
      <div className="flex items-center gap-2">
        {s?.status === "passed" ? (
          <StatusBadge tone="success">✅ passed</StatusBadge>
        ) : (
          <>
            {s?.status === "written" && <StatusBadge>✍️ written</StatusBadge>}
            <Button
              size="sm"
              variant={highlight ? "default" : "outline"}
              nativeButton={false}
              render={<Link href={`${ROUND[track].base}/check/${s?.number}`} />}
            >
              {s?.status === "written" ? "Continue the check" : "Start"}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

/** HLD → HLD check, System design → SD check: the stories still to learn, your own designs, the learnt ones. */
export async function CheckList({ track }: { track: StoryTrack }) {
  const r = ROUND[track];
  const [open, passed, own, waiting] = await Promise.all([
    api.documents("story", `&status=open&track=${track}`),
    api.documents("story", `&status=passed&track=${track}`),
    api.ownHlds(track),
    waitedOn(track),
  ]);
  const learnt = passed.filter((d) => !own.some((o) => o.id === d.id)); // own designs have their own card

  return (
    <div className="flex flex-col gap-6">
      <OwnHldForm track={track} />
      <Card>
        <CardHeader>
          <CardTitle>Not learnt yet ({open.length})</CardTitle>
          <CardDescription>Oldest first. Your lessons repeat these until they pass.</CardDescription>
        </CardHeader>
        <CardContent>
          {open.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing open in {r.title.toLowerCase()}. New stories come with the daily lesson.</p>
          ) : (
            <ul>
              {[...open].sort(byNumber).map((d) => (
                <StoryRow key={d.id} d={d} track={track} highlight={waiting.has(d.story?.number ?? 0)} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      {own.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your own {track === "fsd" ? "designs" : "HLDs"} ({own.length})</CardTitle>
            <CardDescription>Saved whether or not the check passed. They don&apos;t repeat in lessons.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul>
              {own.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 last:border-0">
                  <span className="truncate">
                    <span className="tabular-nums text-muted-foreground">#{o.number}</span> {o.title}
                  </span>
                  <span className="flex items-center gap-2">
                    {o.status === "passed" ? (
                      <StatusBadge tone="success">✅ passed {o.passedAt}</StatusBadge>
                    ) : (
                      <StatusBadge tone="warning">not passed</StatusBadge>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      nativeButton={false}
                      render={<Link href={o.status === "passed" ? `/doc/${o.id}` : `${r.base}/check/${o.number}`} />}
                    >
                      {o.status === "passed" ? "Read" : "Continue the check"}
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
          <CardHeader>
            <CardTitle>Learnt ({learnt.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <ul>
              {[...learnt].sort(byNumber).map((d) => (
                <StoryRow key={d.id} d={d} track={track} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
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
        title={`${r.check} · Story #${story.number}`}
        description={
          <>
            {story.title} ·{" "}
            {story.source === "own" && (
              <>
                <StatusBadge>your own {r.design}</StatusBadge> ·{" "}
              </>
            )}
            <Link href={`/doc/${story.id}`} className="underline">
              read the story
            </Link>{" "}
            (not during the check) ·{" "}
            <StatusBadge tone={story.status === "passed" ? "success" : "warning"}>
              {story.status === "passed" ? "✅ passed" : story.status === "written" ? "✍️ written, check pending" : "⏳ not written"}
            </StatusBadge>
          </>
        }
      />
      <HldCheckView key={story.number} initial={state} />
    </>
  );
}

/** All stories of one round, in log order. */
export async function StoryList({ track }: { track: StoryTrack }) {
  const r = ROUND[track];
  const docs = [...(await api.documents("story", `&track=${track}`))].sort(byNumber);
  return (
    <>
      <PageHeader title="All stories" description={`${docs.length} ${r.title.toLowerCase()} stories, in the order they were first shown.`} />
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Story</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Shown</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {docs.map((d) => (
                <TableRow key={d.id} className="align-top">
                  <TableCell className="tabular-nums text-muted-foreground">{d.story?.number ?? "—"}</TableCell>
                  <TableCell className="min-w-64 whitespace-normal">
                    <Link href={`/doc/${d.id}`} className="font-medium hover:underline">
                      {d.title}
                    </Link>
                    {d.story?.takeaway && <div className="text-sm text-muted-foreground">{d.story.takeaway}</div>}
                    {d.story?.source === "own" && <StatusBadge>your own {r.design}</StatusBadge>}
                  </TableCell>
                  <TableCell className="max-w-56 whitespace-normal text-muted-foreground">{d.story?.category ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {d.story?.status === "passed" ? (
                      <StatusBadge tone="success">✅ learnt</StatusBadge>
                    ) : d.story?.status === "written" ? (
                      <StatusBadge tone="warning">✍️ check pending</StatusBadge>
                    ) : (
                      <StatusBadge>⏳ not written</StatusBadge>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{d.story?.shownCount ?? 0}×</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
