import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api, type DocumentRow } from "@/lib/api";
import { addDays, todayIso } from "@/lib/dates";
import { OwnHldForm } from "@/components/own-hld-form";
import { PageHeader, PageSkeleton, StatusBadge } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "HLD check" };

export default function HldCheckListPage() {
  return (
    <>
      <PageHeader
        title="HLD check"
        description="Write a story in your own words, then answer Claude's questions. It counts as learnt once every answer passes."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Stories />
      </Suspense>
    </>
  );
}

function StoryRow({ d, highlight }: { d: DocumentRow; highlight?: boolean }) {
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
              render={<Link href={`/hld/check/${s?.number}`} />}
            >
              {s?.status === "written" ? "Continue the check" : "Start"}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

async function Stories() {
  const [open, passed, own, gate] = await Promise.all([
    api.documents("story", "&status=open"),
    api.documents("story", "&status=passed"),
    api.ownHlds(),
    api.lessonGate(addDays(todayIso(), 1)),
  ]);
  const learnt = passed.filter((d) => !own.some((o) => o.id === d.id)); // own HLDs have their own card
  const byNumber = (a: DocumentRow, b: DocumentRow) => (a.story?.number ?? 0) - (b.story?.number ?? 0);
  const waitedOn = new Set(
    gate.tracks.find((t) => t.track === "HLD")?.open.flatMap((x) => x.match(/^Story #(\d+)/)?.[1] ?? []).map(Number)
  );

  return (
    <div className="flex flex-col gap-6">
      <OwnHldForm />
      <Card>
        <CardHeader>
          <CardTitle>Not learnt yet ({open.length})</CardTitle>
          <CardDescription>Oldest first. Your lessons repeat these until they pass.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul>
            {[...open].sort(byNumber).map((d) => (
              <StoryRow key={d.id} d={d} highlight={waitedOn.has(d.story?.number ?? 0)} />
            ))}
          </ul>
        </CardContent>
      </Card>
      {own.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your own HLDs ({own.length})</CardTitle>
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
                    {o.status === "passed" ? <StatusBadge tone="success">✅ passed {o.passedAt}</StatusBadge> : <StatusBadge tone="warning">not passed</StatusBadge>}
                    <Button size="sm" variant="outline" nativeButton={false} render={<Link href={o.status === "passed" ? `/doc/${o.id}` : `/hld/check/${o.number}`} />}>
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
                <StoryRow key={d.id} d={d} />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
