import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ConceptChapter, databaseTrack } from "@/components/concept-pages";
import { PageSkeleton } from "@/components/dashboard";

type Props = { params: Promise<{ db: string; slug: string }> };

export const metadata: Metadata = { title: "Database concept" };

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Chapter params={params} />
    </Suspense>
  );
}

async function Chapter({ params }: Props) {
  const track = databaseTrack((await params).db);
  if (!track) notFound();
  return <ConceptChapter track={track} params={params} />;
}
