import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Check, Circle } from "lucide-react";
import { api } from "@/lib/api";
import { formatMinutes } from "@/lib/problem-time";
import { Markdown } from "@/components/markdown";
import { levelTone, PageHeader, PageSkeleton, StatusBadge } from "@/components/dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "DSA plan" };

export default function DsaPlanPage() {
  return (
    <>
      <PageHeader
        title="Plan"
        description="What each day practises and its problems, week by week."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Plan />
      </Suspense>
    </>
  );
}

async function Plan() {
  const [weeks, stats] = await Promise.all([api.dsaPlan(), api.stats()]);
  const nextId = stats.upNext?.id;

  return (
    <div className="flex flex-col gap-6">
      {weeks.map((w) => {
        const inPlan = w.problems.filter((p) => p.slot !== "W");
        const cleared = inPlan.filter((p) => p.status === "Cleared").length;
        const done = cleared === inPlan.length && inPlan.length > 0;
        return (
          <Card key={w.week}>
            {/* Finished weeks start folded so the open week is on screen */}
            <details open={!done} className="group/week">
              <summary className="cursor-pointer list-none">
                <CardHeader>
                  <CardTitle>
                    Week {w.week}: {w.title}
                  </CardTitle>
                  <CardDescription>
                    {cleared} / {inPlan.length} cleared{done && " ✓ (click to show)"}
                  </CardDescription>
                </CardHeader>
              </summary>
              <CardContent className="flex flex-col gap-5 pt-3">
                {w.intro && (
                  <div className="text-sm text-muted-foreground">
                    <Markdown>{w.intro}</Markdown>
                  </div>
                )}
                {w.days.map((d) => {
                  const problems = w.problems.filter((p) => p.day === d.day);
                  return (
                    <section key={d.day} className="border-l-2 pl-4">
                      <h3 className="font-medium">
                        Day {d.day}: {d.title}
                      </h3>
                      <ul className="mt-2 flex flex-col gap-1.5">
                        {problems.map((p) => (
                          <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
                            {p.status === "Cleared" ? (
                              <Check className="size-4 text-success" />
                            ) : (
                              <Circle className="size-4 text-muted-foreground" />
                            )}
                            <Link href={`/dsa/${p.lcNumber ?? p.id}`} className="font-medium hover:underline">
                              {p.lcNumber && `LC ${p.lcNumber} `}
                              {p.title.replace(/\s*\*\(.+\)\*$/, "")}
                            </Link>
                            <StatusBadge tone={levelTone(p.level)}>{p.level}</StatusBadge>
                            <span className="text-muted-foreground tabular-nums">{formatMinutes(p.expectedMinutes)}</span>
                            <span className="text-muted-foreground">{p.pattern}</span>
                            {p.id === nextId && <StatusBadge tone="success">up next</StatusBadge>}
                          </li>
                        ))}
                      </ul>
                      {d.focusMd && (
                        <div className="mt-2 rounded-md bg-muted/50 px-3 py-2 text-sm">
                          <Markdown>{`**Focus:** ${d.focusMd}`}</Markdown>
                        </div>
                      )}
                    </section>
                  );
                })}
              </CardContent>
            </details>
          </Card>
        );
      })}
    </div>
  );
}
