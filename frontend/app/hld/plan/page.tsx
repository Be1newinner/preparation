import { Suspense } from "react";
import type { Metadata } from "next";
import { DesignPlan } from "@/components/design-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "HLD plan" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DesignPlan kind="hld" />
    </Suspense>
  );
}
