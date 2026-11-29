import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckList } from "@/components/design-check-pages";
import { PageHeader, PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "Backend SD check" };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Backend SD check"
        description="Backend system design. Write a story in your own words, then answer Claude's questions. It counts as learnt once every answer passes."
      />
      <Suspense fallback={<PageSkeleton />}>
        <CheckList track="hld" />
      </Suspense>
    </>
  );
}
