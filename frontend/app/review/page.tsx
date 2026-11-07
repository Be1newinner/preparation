import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api, type ReviewCard } from "@/lib/api";
import { Markdown } from "@/components/markdown";
import { PageHeader, PageSkeleton, StatusBadge, type Tone } from "@/components/dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Recall cards" };

export default function ReviewPage() {
  return (
    <>
      <PageHeader
        title="Recall cards"
        description={
          <>
            Every card and where it is. ✅ moves a card up a box, 🟡 or ❌ sends it back to box 1. Each day holds at most 10 cards; ones you skip roll to the next day with room, so they never pile up.{" "}
            <Link href="/review/practice" className="font-medium text-foreground underline underline-offset-4">
              Practise the due ones
            </Link>
          </>
        }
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

  return (
    <div className="flex flex-col gap-6">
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
