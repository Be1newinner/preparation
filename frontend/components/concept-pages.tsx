import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api, orNotFound, type ConceptTrack } from "@/lib/api";
import { headingsOf, Markdown } from "@/components/markdown";
import { PageHeader } from "@/components/dashboard";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

/** DSA, LLD, HLD and frontend SD share the Concepts list and chapter pages. */

const DESCRIPTION: Record<ConceptTrack, string> = {
  dsa: "The data structures and patterns an SDE-2 coding round draws on, in the order to learn them.",
  lld: "Object-oriented design, SOLID, design patterns and the concurrency and data rules behind a machine coding round.",
  hld: "The building blocks of a backend design: networking, storage, caching, messaging and reliability.",
  fsd: "What a frontend design round expects: rendering, performance, state, data, security and accessibility.",
};

const QUESTIONS_ID = "questions-and-answers";

export async function ConceptList({ track }: { track: ConceptTrack }) {
  const concepts = await api.concepts(track);
  const groups = [...new Set(concepts.map((c) => c.group))];

  return (
    <>
      <PageHeader title="Concepts" description={DESCRIPTION[track]} />
      {concepts.length === 0 && <p className="text-sm text-muted-foreground">No chapters yet.</p>}
      <div className="flex flex-col gap-10">
        {groups.map((group) => (
          <section key={group}>
            <h2 className="mb-3 text-lg font-semibold">{group}</h2>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {concepts
                .filter((c) => c.group === group)
                .map((c) => (
                  <li key={c.slug}>
                    <Link
                      href={`/${track}/concepts/${c.slug}`}
                      className="flex h-full flex-col rounded-lg border p-4 transition-colors hover:bg-muted"
                    >
                      <span className="font-medium">
                        <span className="mr-1.5 tabular-nums text-muted-foreground">{c.position}.</span>
                        {c.title}
                      </span>
                      <span className="mt-1 text-sm text-muted-foreground">{c.summary}</span>
                      <span className="mt-auto pt-3 text-xs text-muted-foreground">{c._count.questions} questions</span>
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

export async function ConceptChapter({ track, params }: { track: ConceptTrack; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const concept = await orNotFound(api.concept(track, slug));
  const toc = [...headingsOf(concept.bodyMd), { id: QUESTIONS_ID, text: "Questions and answers" }];

  return (
    <div className="grid gap-8 xl:grid-cols-[minmax(0,48rem)_14rem] xl:justify-between">
      <article className="min-w-0">
        <Breadcrumb className="mb-4">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href={`/${track}/concepts`} />}>Concepts</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>{concept.group}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <PageHeader title={concept.title} description={concept.summary} />
        <Markdown>{concept.bodyMd}</Markdown>

        <section className="mt-12 border-t pt-8">
          <h2 id={QUESTIONS_ID} className="scroll-mt-20 text-xl font-semibold">
            Questions and answers
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Answer out loud first, then open it to compare.</p>
          <ol className="mt-4 flex flex-col gap-3">
            {concept.questions.map((q) => (
              <li key={q.id}>
                <details className="rounded-lg border open:bg-muted/30">
                  <summary className="cursor-pointer p-4 font-medium">
                    {q.position}. {q.question}
                  </summary>
                  <div className="border-t p-4">
                    <Markdown>{q.answerMd}</Markdown>
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </section>

        <nav aria-label="Chapters" className="mt-10 flex justify-between gap-4 border-t pt-4 text-sm">
          {concept.prev ? (
            <Link
              href={`/${track}/concepts/${concept.prev.slug}`}
              className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
            >
              <ChevronLeft className="size-4 shrink-0" aria-hidden="true" /> {concept.prev.title}
            </Link>
          ) : (
            <span />
          )}
          {concept.next && (
            <Link
              href={`/${track}/concepts/${concept.next.slug}`}
              className="flex items-center gap-1 text-right text-muted-foreground hover:text-foreground"
            >
              {concept.next.title} <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
            </Link>
          )}
        </nav>
      </article>

      <aside className="hidden xl:block">
        <nav aria-label="On this page" className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto text-sm">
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
    </div>
  );
}
