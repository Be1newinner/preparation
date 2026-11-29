import { Suspense } from "react";
import type { Metadata } from "next";
import { DesignLearnings } from "@/components/design-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "Backend SD learnings" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DesignLearnings kind="hld" />
    </Suspense>
  );
}
