import { Suspense } from "react";
import { api, orNotFound } from "@/lib/api";
import { DocumentView } from "@/components/document-view";
import { PageSkeleton } from "@/components/dashboard";
import { WalkthroughPage } from "@/components/walkthrough/walkthrough-page";
import { isWalkthrough } from "@/lib/walkthrough";

export default function DocPage({ params, searchParams }: PageProps<"/doc/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Doc params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Doc({
  params,
  searchParams,
}: {
  params: PageProps<"/doc/[id]">["params"];
  searchParams: PageProps<"/doc/[id]">["searchParams"];
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const doc = await orNotFound(api.document(id));
  // 45-minute system design walkthroughs: text guide or the interactive one (?view=interactive)
  if (doc.kind === "system-design" && isWalkthrough(doc.title, doc.content)) {
    return <WalkthroughPage doc={doc} mode={query.view === "interactive" ? "interactive" : "read"} />;
  }
  if (doc.kind !== "lesson" || !doc.date) return <DocumentView doc={doc} />;
  // Lessons: tonight's check-in, and the lessons before and after for day-to-day reading
  const [checkIn, lessons] = await Promise.all([api.checkIn(doc.date), api.lessons()]);
  const i = lessons.findIndex((l) => l.id === doc.id); // newest first
  const around = (l: (typeof lessons)[number] | undefined) => (l ? { id: l.id, label: `${l.date} · ${l.topic}`.slice(0, 60) } : null);
  return <DocumentView doc={doc} checkIn={checkIn} prev={around(lessons[i + 1])} next={around(lessons[i - 1])} />;
}
