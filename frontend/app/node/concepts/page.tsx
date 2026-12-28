import { Suspense } from "react";
import type { Metadata } from "next";
import { ConceptList } from "@/components/concept-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "Node.js concepts" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ConceptList track="node" />
    </Suspense>
  );
}
