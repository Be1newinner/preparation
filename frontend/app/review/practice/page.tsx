import { Suspense } from "react";
import type { Metadata } from "next";
import { api } from "@/lib/api";
import { todayIso } from "@/lib/dates";
import { PageSkeleton } from "@/components/dashboard";
import { RecallPractice } from "@/components/recall-practice";

export const metadata: Metadata = { title: "Practise recall" };

export default function PracticePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Practice />
    </Suspense>
  );
}

async function Practice() {
  const today = todayIso();
  const [cards, progress] = await Promise.all([api.reviewCards(), api.practice()]);
  // The API sorts due work first: oldest due, then the lowest box
  const due = cards.filter((c) => !c.holdNote && c.nextDue !== null && c.nextDue <= today);
  return <RecallPractice cards={due} initialGraded={progress.graded} goal={progress.goal} />;
}
