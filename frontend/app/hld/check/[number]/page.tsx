import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api, orNotFound } from "@/lib/api";
import { HldCheckView } from "@/components/hld-check";
import { PageHeader, PageSkeleton, StatusBadge } from "@/components/dashboard";

export const metadata: Metadata = { title: "HLD check" };

export default function HldCheckPage({ params }: { params: Promise<{ number: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Check params={params} />
    </Suspense>
  );
}

async function Check({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const state = await orNotFound(api.hldCheck(Number(number)));
  const { story } = state;
  return (
    <>
      <PageHeader
        title={`HLD check · Story #${story.number}`}
        description={
          <>
            {story.title} · {story.source === "own" && <><StatusBadge>your own HLD</StatusBadge>{" "}·{" "}</>}
            <Link href={`/doc/${story.id}`} className="underline">
              read the story
            </Link>{" "}
            (not during the check) ·{" "}
            <StatusBadge tone={story.status === "passed" ? "success" : "warning"}>
              {story.status === "passed" ? "✅ passed" : story.status === "written" ? "✍️ written, check pending" : "⏳ not written"}
            </StatusBadge>
          </>
        }
      />
      <HldCheckView key={story.number} initial={state} />
    </>
  );
}
