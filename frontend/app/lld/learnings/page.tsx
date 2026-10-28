import { Suspense } from "react";
import type { Metadata } from "next";
import { DesignLearnings } from "@/components/design-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "LLD learnings" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DesignLearnings kind="lld" />
    </Suspense>
  );
}
