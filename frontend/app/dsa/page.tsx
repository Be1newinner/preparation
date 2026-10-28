import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api, type DsaProblem } from "@/lib/api";
import { dueLabel, todayIso } from "@/lib/dates";
import { levelTone, PageHeader, PageSkeleton, StatusBadge } from "@/components/dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "DSA tracker" };

export default function DsaPage() {
  return (
    <>
      <PageHeader title="Problems" description="Re-solves due first, then every week's problems. Open one to see your attempts." />
      <Suspense fallback={<PageSkeleton />}>
        <Tracker />
      </Suspense>
    </>
  );
}

const href = (p: DsaProblem) => `/dsa/${p.lcNumber ?? p.id}`;
const shortTitle = (t: string) => t.replace(/\s*\*\(.+\)\*$/, ""); // drop "*(extra warm-up …)*"

function ColdCell({ p }: { p: DsaProblem }) {
  if (p.gotItCold === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span title={p.gotItColdNote ?? undefined}>
      <StatusBadge tone={p.gotItCold ? "success" : "warning"}>{p.gotItCold ? "Y" : "N"}</StatusBadge>
    </span>
  );
}

function NextDueCell({ p, today }: { p: DsaProblem; today: string }) {
  if (p.status !== "Cleared") return <span className="text-muted-foreground">—</span>;
  if (p.recallCard) return <StatusBadge>card {p.recallCard}</StatusBadge>;
  const due = p.nextDue ?? p.resolveDue;
  if (!due || !/^\d{4}-/.test(due)) return <span className="text-muted-foreground">{due ?? "—"}</span>;
  return (
    <span className="whitespace-nowrap tabular-nums">
      {due}
      {due <= today && (
        <StatusBadge tone={due < today ? "danger" : "warning"} className="ml-1.5">
          {dueLabel(due, today)}
        </StatusBadge>
      )}
    </span>
  );
}

async function Tracker() {
  const [weeks, due] = await Promise.all([api.weeks(), api.due()]);
  const today = todayIso();
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle id="due" className="scroll-mt-20">
            Re-solves due ({due.length})
          </CardTitle>
          <CardDescription>
            In the order the lesson picks them (at most 2 a day): never re-solved first, then the oldest
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {due.map((p) => (
            <Link
              key={p.id}
              href={href(p)}
              className="rounded-lg border px-2.5 py-1.5 text-sm transition-colors hover:bg-muted"
            >
              <span className="font-medium">LC {p.lcNumber}</span> {p.title}
              <span className={p.due < today ? "text-destructive" : "text-muted-foreground"}>
                {" "}
                · {dueLabel(p.due, today)}
              </span>
              {p.resolves > 0 && <span className="text-warning"> · tried {p.resolves}×</span>}
            </Link>
          ))}
          {due.length === 0 && <p className="text-sm text-muted-foreground">Nothing due.</p>}
        </CardContent>
      </Card>

      {weeks.map((w) => {
        const inPlan = w.problems.filter((p) => p.slot !== "W");
        const cleared = inPlan.filter((p) => p.status === "Cleared").length;
        return (
          <Card key={w.week}>
            {/* A fully cleared week starts folded: the open work stays on screen */}
            <details open={cleared < inPlan.length} className="group/week">
              <summary className="cursor-pointer list-none">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ChevronRight className="size-4 transition-transform group-open/week:rotate-90" />
                    Week {w.week}: {w.title}
                  </CardTitle>
                  <CardDescription className="pl-6">
                    {cleared} / {inPlan.length} cleared{cleared === inPlan.length && " ✓ (click to show)"}
                  </CardDescription>
                </CardHeader>
              </summary>
              <CardContent className="pt-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Day</TableHead>
                      <TableHead>Problem</TableHead>
                      <TableHead>Pattern</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Solved</TableHead>
                      <TableHead>Cold</TableHead>
                      <TableHead className="text-right">Trials</TableHead>
                      <TableHead>Next due</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {w.problems.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {p.day}
                          {p.slot === "W" && <span title="Extra warm-up, not in the plan count"> · W</span>}
                        </TableCell>
                        <TableCell>
                          <Link href={href(p)} className="font-medium hover:underline">
                            {p.lcNumber && <span className="text-muted-foreground">{p.lcNumber}. </span>}
                            {shortTitle(p.title)}
                          </Link>{" "}
                          <StatusBadge tone={levelTone(p.level)} className="ml-1">
                            {p.level}
                          </StatusBadge>
                        </TableCell>
                        <TableCell className="max-w-56 truncate text-muted-foreground" title={p.pattern}>
                          {p.pattern}
                        </TableCell>
                        <TableCell>
                          <StatusBadge tone={p.status === "Cleared" ? "success" : "neutral"}>{p.status}</StatusBadge>
                        </TableCell>
                        <TableCell className="tabular-nums">{p.dateSolved ?? "—"}</TableCell>
                        <TableCell>
                          <ColdCell p={p} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{p._count.attempts || "—"}</TableCell>
                        <TableCell>
                          <NextDueCell p={p} today={today} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </details>
          </Card>
        );
      })}
    </div>
  );
}
