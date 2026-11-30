import { Suspense } from "react";
import type { Metadata } from "next";
import { DesignGuides } from "@/components/design-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "Frontend SD guides" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DesignGuides kind="fsd" />
    </Suspense>
  );
}
