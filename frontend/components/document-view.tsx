import type { ReactNode } from "react";
import Link from "next/link";
import type { CheckIn, DocumentRow } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { headingsOf, Markdown } from "@/components/markdown";
import { KIND_LABELS, kindHref } from "@/lib/kinds";
import { ProblemTime } from "@/components/problem-time";
import { StatusBadge } from "@/components/dashboard";
import { MarkReadButton } from "@/components/mark-read-button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

type Neighbour = { id: string; label: string } | null;

/**
 * One document: breadcrumb, its detail columns as badges, then the body in a
 * readable column, with an "On this page" list beside it on wide screens.
 */
export function DocumentView({
  doc,
  checkIn,
  prev,
  next,
  toolbar,
}: {
  doc: DocumentRow & { content: string };
  checkIn?: CheckIn | null;
  prev?: Neighbour;
  next?: Neighbour;
  /** Shown under the badges, above the body (e.g. the Read / Interactive switch on walkthroughs) */
  toolbar?: ReactNode;
}) {
  const toc = doc.format === "md" ? headingsOf(doc.content) : [];
  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,48rem)_14rem] xl:justify-between">
      <article className="min-w-0" data-annotation-scope={`/doc/${doc.id}`}>
        <Breadcrumb className="mb-4">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href={kindHref(doc.kind)} />}>
                {KIND_LABELS[doc.kind] ?? doc.kind}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="max-w-80 truncate">{doc.date ?? doc.title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="mb-6 flex flex-wrap gap-1.5">
          {doc.lesson && (
            <StatusBadge>
              Lesson {doc.lesson.number}
              {doc.lesson.week ? ` · Week ${doc.lesson.week}` : ""}
              {doc.lesson.day ? ` · Day ${doc.lesson.day}` : ""}
            </StatusBadge>
          )}
          {doc.lesson?.readAt && <StatusBadge tone="success">Read {doc.lesson.readAt}</StatusBadge>}
          {doc.story && (
            <>
              {doc.story.number && <StatusBadge>Story #{doc.story.number}</StatusBadge>}
              <StatusBadge tone={doc.story.status === "passed" ? "success" : "warning"}>
                {doc.story.status === "passed"
                  ? "Passed"
                  : doc.story.status === "written"
                    ? "Written"
                    : "Not written"}
              </StatusBadge>
              <StatusBadge>Shown {doc.story.shownCount}×</StatusBadge>
              {doc.story.number && doc.story.status !== "passed" && (
                <Link href={`/hld/check/${doc.story.number}`} className="text-sm underline">
                  Take the check
                </Link>
              )}
            </>
          )}
          {doc.teamMeeting?.present && <StatusBadge>Present: {doc.teamMeeting.present}</StatusBadge>}
          <StatusBadge>updated {doc.updatedAt.slice(0, 10)}</StatusBadge>
        </div>

        {doc.story?.number && (
          <div className="mb-6">
            <ProblemTime
              item={{ kind: "story", number: doc.story.number }}
              expected={doc.story.expectedMinutes}
              taken={doc.story.timeTakenMinutes}
              solved={doc.story.status === "passed"}
            />
          </div>
        )}

        {toolbar}

        {checkIn && <CheckInCard checkIn={checkIn} />}

        {doc.format === "json" ? (
          <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-sm">{doc.content}</pre>
        ) : (
          <Markdown basePath={doc.sourcePath ?? undefined}>{doc.content}</Markdown>
        )}

        {doc.lesson && (
          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
            <span className="text-sm text-muted-foreground">
              {doc.lesson.readAt ? `Marked read on ${doc.lesson.readAt}.` : "Finished reading? Tick it off on Today."}
            </span>
            <MarkReadButton id={doc.id} read={!!doc.lesson.readAt} variant={doc.lesson.readAt ? "ghost" : "default"} />
          </div>
        )}

        {(prev || next) && (
          <nav className="mt-10 flex justify-between gap-4 border-t pt-4 text-sm">
            {prev ? (
              <Link
                href={`/doc/${prev.id}`}
                className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <ChevronLeft className="size-4" /> {prev.label}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                href={`/doc/${next.id}`}
                className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                {next.label} <ChevronRight className="size-4" />
              </Link>
            )}
          </nav>
        )}
      </article>

      {toc.length > 2 && (
        <aside className="hidden xl:block">
          <nav className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto text-sm">
            <div className="mb-2 text-xs font-medium text-muted-foreground">On this page</div>
            <ul className="flex flex-col gap-1 border-l">
              {toc.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    className="-ml-px block border-l border-transparent py-0.5 pl-3 text-muted-foreground hover:border-foreground hover:text-foreground"
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      )}
    </div>
  );
}

const grade = { correct: "Correct:", partial: "Partial:", missed: "Missed:" } as const;
const taskTone = { done: "success", partly: "warning", skipped: "neutral" } as const;

/** The evening check-in recorded through the API (shown above the lesson body). */
function CheckInCard({ checkIn: c }: { checkIn: CheckIn }) {
  const confidence = [
    ["DSA", c.confidenceDsa],
    ["SD 1", c.confidenceSd1],
    ["SD 2", c.confidenceSd2],
    ["Main", c.confidenceMain],
    ["LLD", c.confidenceLld],
  ].filter(([, v]) => v !== null);
  const notes = [
    ["What confused me", c.confused],
    ["The one thing I'll remember", c.remembered],
    ["Tomorrow should", c.tomorrow],
  ].filter(([, v]) => v);

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Check-in</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <div className="flex flex-wrap gap-1.5">
          {c.energy !== null && <StatusBadge>Energy {c.energy}/5</StatusBadge>}
          {c.load && <StatusBadge>Load: {c.load}</StatusBadge>}
          {c.quizScore && <StatusBadge>Quiz {c.quizScore}</StatusBadge>}
          {confidence.map(([label, v]) => (
            <StatusBadge key={label}>
              {label} confidence {v}/5
            </StatusBadge>
          ))}
        </div>
        {c.tasks.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {c.tasks.map((t) => (
              <StatusBadge key={t.task} tone={taskTone[t.status]}>
                {t.task}: {t.status}
              </StatusBadge>
            ))}
          </div>
        )}
        {c.answers.length > 0 && (
          <ol className="list-decimal space-y-1 pl-5">
            {c.answers.map((a, i) => (
              <li key={i}>
                {grade[a.grade]} {a.question}
                {a.cardCode && <span className="text-muted-foreground"> ({a.cardCode})</span>}
                {a.note && <span className="text-muted-foreground"> · {a.note}</span>}
              </li>
            ))}
          </ol>
        )}
        {notes.map(([label, v]) => (
          <p key={label}>
            <span className="text-muted-foreground">{label}:</span> {v}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}
