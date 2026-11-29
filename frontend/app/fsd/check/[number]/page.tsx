import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckDetail } from "@/components/design-check-pages";
import { PageSkeleton } from "@/components/dashboard";

export const metadata: Metadata = { title: "Frontend SD check" };

export default function Page({ params }: { params: Promise<{ number: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  return <CheckDetail track="fsd" number={Number(number)} />;
}
