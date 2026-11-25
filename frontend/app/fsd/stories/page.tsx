import { Suspense } from "react";
import type { Metadata } from "next";
import { StoryList } from "@/components/design-check-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "Frontend SD stories" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StoryList track="fsd" />
    </Suspense>
  );
}
