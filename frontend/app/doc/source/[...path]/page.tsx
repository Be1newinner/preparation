import { Suspense } from "react";
import { api, orNotFound } from "@/lib/api";
import { DocumentView } from "@/components/document-view";
import { PageSkeleton } from "@/components/dashboard";

/** Opens a document by the repo path it was imported from, so old relative links in markdown keep working. */
export default function DocBySourcePage({ params }: PageProps<"/doc/source/[...path]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Doc params={params} />
    </Suspense>
  );
}

async function Doc({ params }: { params: PageProps<"/doc/source/[...path]">["params"] }) {
  const path = (await params).path.map(decodeURIComponent).join("/");
  const doc = await orNotFound(api.bySource(path));
  if (doc.kind !== "lesson" || !doc.date) return <DocumentView doc={doc} />;
  // Lessons: tonight's check-in, and the lessons before and after for day-to-day reading
  const [checkIn, lessons] = await Promise.all([api.checkIn(doc.date), api.lessons()]);
  const i = lessons.findIndex((l) => l.id === doc.id); // newest first
  const around = (l: (typeof lessons)[number] | undefined) => (l ? { id: l.id, label: `${l.date} · ${l.topic}`.slice(0, 60) } : null);
  return <DocumentView doc={doc} checkIn={checkIn} prev={around(lessons[i + 1])} next={around(lessons[i - 1])} />;
}
