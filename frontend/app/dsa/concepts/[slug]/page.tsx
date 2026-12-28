import { Suspense } from "react";
import type { Metadata } from "next";
import { ConceptChapter } from "@/components/concept-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "DSA concept" };

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ConceptChapter track="dsa" params={params} />
    </Suspense>
  );
}
