import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { ConceptList, databaseTrack } from "@/components/concept-pages";
import { PageSkeleton } from "@/components/dashboard";

type Props = { params: Promise<{ db: string }> };

export const metadata: Metadata = { title: "Databases" };

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Database params={params} />
    </Suspense>
  );
}

async function Database({ params }: Props) {
  const track = databaseTrack((await params).db);
  if (!track) notFound();
  return <ConceptList track={track} />;
}
