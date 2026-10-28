import { Suspense } from "react";
import type { Metadata } from "next";
import { DesignTracker } from "@/components/design-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "LLD tracker" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DesignTracker kind="lld" />
    </Suspense>
  );
}
