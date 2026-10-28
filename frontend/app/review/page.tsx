import { Suspense } from "react";
import type { Metadata } from "next";
import { api, type ReviewCard } from "@/lib/api";
import { Markdown } from "@/components/markdown";
import { PageHeader, PageSkeleton, StatCard, StatusBadge, type Tone } from "@/components/dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Review queue" };

export default function ReviewPage() {
  return (
    <>
      <PageHeader
        title="Review queue"
        description="Ideas to say out loud (Leitner boxes). ✅ moves a card up a box, 🟡 / ❌ sends it back to box 1."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Queue />
      </Suspense>
    </>
  );
}

const resultBadge: Record<string, { tone: Tone; label: string }> = {
  correct: { tone: "success", label: "✅" },
  partial: { tone: "warning", label: "🟡" },
  missed: { tone: "danger", label: "❌" },
};

function CardRows({ cards, today }: { cards: ReviewCard[]; today: string }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-14">ID</TableHead>
          <TableHead>Recall cue</TableHead>
          <TableHead>Type</TableHead>
          <TableHead className="text-right">Box</TableHead>
          <TableHead>Next due</TableHead>
          <TableHead>Last</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {cards.map((c) => {
          const overdue = c.nextDue !== null && c.nextDue < today;
          return (
            <TableRow key={c.code}>
              <TableCell className="align-top tabular-nums text-muted-foreground">{c.code}</TableCell>
              <TableCell className="min-w-72 whitespace-normal align-top">
                <Markdown>{c.cue}</Markdown>
                {c.sourceMd && (
                  <div className="mt-1 text-xs text-muted-foreground [&_.markdown]:text-xs">
                    <Markdown basePath="interviews/plan/review-queue.md">{c.sourceMd}</Markdown>
                  </div>
                )}
              </TableCell>
              <TableCell className="align-top">
                <StatusBadge>{c.type}</StatusBadge>
              </TableCell>
              <TableCell className="text-right align-top tabular-nums">{c.box}</TableCell>
              <TableCell className="align-top whitespace-nowrap">
                {c.retired ? (
                  <StatusBadge tone="success">retired</StatusBadge>
                ) : c.holdNote ? (
                  <span className="text-xs text-muted-foreground" title={c.holdNote}>
                    on hold
                  </span>
                ) : (
                  <span className={overdue ? "tabular-nums text-warning" : "tabular-nums"}>{c.nextDue}</span>
                )}
              </TableCell>
              <TableCell className="align-top">
                {c.lastResult ? (
                  <StatusBadge tone={resultBadge[c.lastResult].tone}>{resultBadge[c.lastResult].label}</StatusBadge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

async function Queue() {
  const cards = await api.reviewCards();
  const today = new Date().toLocaleDateString("en-CA");
  const due = cards.filter((c) => !c.holdNote && c.nextDue !== null && c.nextDue <= today);
  const later = cards.filter((c) => !due.includes(c));
  const byBox = [1, 2, 3, 4, 5].map((b) => cards.filter((c) => c.box === b && !c.retired).length);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Due today" value={due.length} hint="including overdue" />
        <StatCard label="Cards" value={cards.length} hint={`${cards.filter((c) => c.holdNote).length} on hold`} />
        <StatCard label="In box 1" value={byBox[0]} hint="still shaky" />
        <StatCard label="Box 3+" value={byBox[2] + byBox[3] + byBox[4]} hint="getting solid" />
      </div>
      {due.length > 12 && (
        <p className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <strong>{due.length} cards are due</strong> because boxes only move when answers are recorded. The morning
          warm-up asks ~6 of them; run <code className="rounded bg-muted px-1">/day-review</code> in the evening and
          each answer moves its card, so this list shrinks day by day.
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Due ({due.length})</CardTitle>
          <CardDescription>Oldest due first, then the lowest box</CardDescription>
        </CardHeader>
        <CardContent>
          <CardRows cards={due} today={today} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Later and on hold ({later.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <CardRows cards={later} today={today} />
        </CardContent>
      </Card>
    </div>
  );
}
