import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Check, Circle } from "lucide-react";
import { api, type LessonRow } from "@/lib/api";
import { todayIso } from "@/lib/dates";
import { PageHeader, PageSkeleton, StatusBadge } from "@/components/dashboard";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Daily lessons" };

export default function LessonsPage() {
  return (
    <>
      <PageHeader
        title="Daily lessons"
        description="One row per lesson. A problem turns green once the tracker shows it solved (new) or re-solved (↻) on or after that day. Grey = optional."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Lessons />
      </Suspense>
    </>
  );
}

function ProblemChip({ p }: { p: LessonRow["problems"][number] }) {
  const label = `LC ${p.lcNumber}${p.role === "resolve" ? " ↻" : ""}`;
  const hint = `${p.title ?? `LC ${p.lcNumber}`} · ${p.role === "resolve" ? "re-solve" : "new"}${p.optional ? " · optional" : ""} · ${p.done ? "done" : "not done"}`;
  return (
    <Link href={`/dsa/${p.lcNumber}`} title={hint}>
      <StatusBadge tone={p.done ? "success" : p.optional ? "neutral" : "warning"} className="gap-1">
        {p.done ? <Check className="size-3" /> : <Circle className="size-3" />}
        {label}
      </StatusBadge>
    </Link>
  );
}

async function Lessons() {
  const lessons = await api.lessons();
  const today = todayIso();
  return (
    <Card>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Topic</TableHead>
              <TableHead>DSA problems</TableHead>
              <TableHead className="text-right">Solved</TableHead>
              <TableHead>Check-in</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lessons.map((l) => {
              const required = l.problems.filter((p) => !p.optional);
              const done = required.filter((p) => p.done).length;
              return (
                <TableRow key={l.id} className={l.date === today ? "bg-primary/5" : undefined}>
                  <TableCell className="tabular-nums text-muted-foreground">{l.number}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="tabular-nums">{l.date}</div>
                    <div className="text-xs text-muted-foreground">
                      {l.date === today ? <StatusBadge tone="success">today</StatusBadge> : l.weekday}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {l.week ? `W${l.week}` : "—"}
                    {l.day ? ` · D${l.day}` : ""}
                  </TableCell>
                  <TableCell className="max-w-80 whitespace-normal">
                    <Link href={`/doc/${l.id}`} className="font-medium hover:underline">
                      {l.topic || l.title}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <div className="flex flex-wrap gap-1">
                      {l.problems.map((p) => (
                        <ProblemChip key={p.lcNumber} p={p} />
                      ))}
                      {l.problems.length === 0 && <span className="text-muted-foreground">—</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {required.length ? `${done} / ${required.length}` : "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <StatusBadge tone={l.checkInDone ? "success" : "neutral"}>
                      {l.checkInDone ? "done" : "—"}
                    </StatusBadge>
                    {l.checkIn?.energy != null && (
                      <span className="ml-1.5 text-xs text-muted-foreground">⚡{l.checkIn.energy}/5</span>
                    )}
                    {l.checkIn?.quizScore && (
                      <span className="ml-1.5 text-xs text-muted-foreground">quiz {l.checkIn.quizScore}</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
