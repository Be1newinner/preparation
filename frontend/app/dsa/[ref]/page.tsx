import Link from "next/link";
import { Suspense } from "react";
import { Code, ExternalLink, Star } from "lucide-react";
import { api, orNotFound, type DsaAttempt } from "@/lib/api";
import { isMustDo } from "@/lib/dsa-must-do";
import { Markdown } from "@/components/markdown";
import { ProblemTime } from "@/components/problem-time";
import { MarkSolvedButton } from "@/components/mark-solved-button";
import { levelTone, PageSkeleton, StatusBadge, verdictTone } from "@/components/dashboard";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export default function ProblemPage({ params }: PageProps<"/dsa/[ref]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Problem params={params} />
    </Suspense>
  );
}

/** Groups trials by session: the first solve, then each re-solve. */
function bySession(attempts: DsaAttempt[]) {
  const groups: { session: string | null; attempts: DsaAttempt[] }[] = [];
  for (const a of attempts) {
    const last = groups.at(-1);
    if (last && last.session === a.session) last.attempts.push(a);
    else groups.push({ session: a.session, attempts: [a] });
  }
  return groups;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

async function Problem({ params }: { params: PageProps<"/dsa/[ref]">["params"] }) {
  const { ref } = await params;
  const p = await orNotFound(api.problem(ref));
  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/dsa" />}>DSA</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>
              Week {p.week} · Day {p.day}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
          {p.lcNumber && <span className="text-muted-foreground">LC {p.lcNumber}</span>}
          {p.title}
          {isMustDo(p.lcNumber) && (
            <span role="img" aria-label="Must do" title="Must do: picked from Weeks 13–17">
              <Star className="size-5 fill-warning text-warning" aria-hidden="true" />
            </span>
          )}
          {p.url && (
            <a href={p.url} target="_blank" rel="noreferrer" aria-label="Open on LeetCode">
              <ExternalLink className="size-4 text-muted-foreground" />
            </a>
          )}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge tone={levelTone(p.level)}>{p.level}</StatusBadge>
          <StatusBadge tone={p.status === "Cleared" ? "success" : "neutral"}>{p.status}</StatusBadge>
          <StatusBadge>{p.pattern}</StatusBadge>
          {p.lcNumber && (p.status !== "Cleared" || p.solutionMd) && (
            <div className="ml-auto flex items-center gap-2">
              {p.status !== "Cleared" && (
                <MarkSolvedButton lcNumber={p.lcNumber} helped={Boolean(p.solutionShownAt)} />
              )}
              {p.solutionMd && (
                <Link href={`/dsa/${p.lcNumber}/code_editor`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <Code data-icon="inline-start" aria-hidden="true" /> Solution
                </Link>
              )}
            </div>
          )}
        </div>
        <div className="mt-2">
          <ProblemTime
            item={{ kind: "dsa", ref: String(p.lcNumber ?? p.id) }}
            expected={p.expectedMinutes}
            taken={p.timeTakenMinutes}
            solved={p.status === "Cleared"}
          />
        </div>
      </div>

      {p.keyTakeaway && (
        <Card>
          <CardHeader>
            <CardDescription>Key takeaway</CardDescription>
          </CardHeader>
          <CardContent>
            <Markdown>{p.keyTakeaway}</Markdown>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Retention</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
            <Field label="Solved">{p.dateSolved ?? "—"}</Field>
            <Field label="Got it cold">
              {p.gotItCold === null ? "—" : p.gotItCold ? "Y" : "N"}
              {p.gotItColdNote && <span className="text-muted-foreground"> ({p.gotItColdNote})</span>}
            </Field>
            <Field label="First re-solve">{p.resolveDue ?? "—"}</Field>
            <Field label="Next due">{p.recallCard ? `Recall card ${p.recallCard}` : (p.nextDue ?? "—")}</Field>
          </dl>
          {p.solvedCold && (
            <Field label="Latest re-solve">
              <span className="text-sm">{p.solvedCold}</span>
            </Field>
          )}
          {p.retentionNotes && <Markdown>{p.retentionNotes}</Markdown>}
        </CardContent>
      </Card>

      {p.retroMd && (
        <Card>
          <CardHeader>
            <CardTitle>Retrospective</CardTitle>
          </CardHeader>
          <CardContent>
            <Markdown>{p.retroMd}</Markdown>
          </CardContent>
        </Card>
      )}

      {bySession(p.attempts).map((g) => (
        <Card key={g.session ?? "first"}>
          <CardHeader>
            <CardTitle>{g.session ?? "First solve"}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {g.attempts.map((a) => (
              <article key={a.id} className="py-4 first:pt-0 last:pb-0">
                <h3 className="flex flex-wrap items-center gap-2 font-medium">
                  {a.n > 0 && <span className="text-muted-foreground">Trial {a.n}</span>}
                  {a.name}
                  {a.verdict && <StatusBadge tone={verdictTone(a.verdict)}>{a.verdict}</StatusBadge>}
                  {a.note && <span className="text-sm font-normal text-muted-foreground">{a.note}</span>}
                </h3>
                <div className="mt-2">
                  <Markdown>
                    {[
                      a.issue && `- *Issue/Failure Mode:* ${a.issue}`,
                      a.why && `- *Why I made it (inferred):* ${a.why}`,
                      a.fix && `- *How I overcame it:* ${a.fix}`,
                      a.bodyMd,
                    ]
                      .filter(Boolean)
                      .join("\n")}
                  </Markdown>
                </div>
              </article>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
