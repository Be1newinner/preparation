import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api, type DesignProblem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { STATUS } from "@/components/design-pages";
import { TimeCells, TimeHeads } from "@/components/time-cells";
import { PageHeader, PageSkeleton, StatusBadge } from "@/components/dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "LLD problems" };

const GROUPS: { track: DesignProblem["track"]; title: string; description: string }[] = [
  { track: "backend", title: "SDE-2 backend", description: "Classes, state and extensibility, in Node.js + TypeScript." },
  { track: "frontend", title: "SDE-2 frontend", description: "Working components in React + TypeScript." },
  {
    track: "fde",
    title: "Forward deployed engineer",
    description: "Integrations, messy customer data and LLM features. Small, practical builds that get extended.",
  },
];

const FILTERS = [
  { role: undefined, title: "All", tracks: ["backend", "frontend", "fde"] },
  { role: "sde2", title: "SDE-2", tracks: ["backend", "frontend"] },
  { role: "fde", title: "FDE", tracks: ["fde"] },
];

const TIERS = ["must-do", "common", "warm-up", "stretch"];
const TIER_LABEL: Record<string, string> = { "must-do": "Must do", common: "Common", "warm-up": "Warm-up", stretch: "Stretch" };
const tierRank = (p: DesignProblem) => TIERS.indexOf(p.tier ?? "common");

/** What you're building now first, then by priority. */
const byPriority = (a: DesignProblem, b: DesignProblem) =>
  Number(b.status === "in-progress") - Number(a.status === "in-progress") || tierRank(a) - tierRank(b) || a.number - b.number;

const isDone = (p: DesignProblem) => p.status === "practised" || p.status === "interview-ready";

type Props = { searchParams: Promise<{ role?: string | string[] }> };

export default function LldPage({ searchParams }: Props) {
  return (
    <>
      <PageHeader title="Problems" description="Every LLD to practise. In progress first, then must-do." />
      <Suspense fallback={<PageSkeleton />}>
        <ProblemList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProblemList({ searchParams }: Props) {
  const [{ role }, problems] = await Promise.all([searchParams, api.designProblems("lld")]);
  const filter = FILTERS.find((f) => f.role === role) ?? FILTERS[0];

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Filter by role" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.title}
            href={f.role ? `/lld?role=${f.role}` : "/lld"}
            aria-current={f === filter ? "true" : undefined}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-sm transition-colors",
              f === filter ? "border-primary font-medium" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {f.title}{" "}
            <span className="tabular-nums">({problems.filter((p) => f.tracks.includes(p.track)).length})</span>
          </Link>
        ))}
      </nav>

      {GROUPS.filter((g) => filter.tracks.includes(g.track)).map((g) => {
        const items = problems.filter((p) => p.track === g.track).sort(byPriority);
        return (
          <Card key={g.track}>
            <CardHeader>
              <CardTitle>{g.title}</CardTitle>
              <CardDescription>
                {g.description}{" "}
                <span className="tabular-nums">
                  {items.filter(isDone).length} / {items.length} practised
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Problem</TableHead>
                    <TableHead>What it tests</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TimeHeads />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((p) => (
                      <TableRow key={p.number} className="align-top">
                        <TableCell className="tabular-nums text-muted-foreground">{p.number}</TableCell>
                        <TableCell className="min-w-56 max-w-md whitespace-normal">
                          <Link href={`/lld/${p.number}`} className="font-medium hover:underline">
                            {p.name}
                          </Link>
                          {p.notes && <div className="text-xs text-muted-foreground">{p.notes.replace(/^Scope: /, "")}</div>}
                        </TableCell>
                        <TableCell className="min-w-48 max-w-sm whitespace-normal text-sm">{p.testing}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <StatusBadge tone={p.tier === "must-do" ? "warning" : "neutral"}>
                            {TIER_LABEL[p.tier ?? "common"] ?? p.tier}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <StatusBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusBadge>
                          {p._count.sessions > 0 && (
                            <Link href="/lld/tracker" className="ml-1 text-xs text-muted-foreground hover:underline">
                              {p._count.sessions} {p._count.sessions === 1 ? "session" : "sessions"}
                            </Link>
                          )}
                        </TableCell>
                        <TimeCells p={p} />
                      </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
