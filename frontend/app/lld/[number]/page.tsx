import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Code } from "lucide-react";
import { api, orNotFound } from "@/lib/api";
import { STATUS, VERDICT } from "@/components/design-pages";
import { PageSkeleton, StatusBadge } from "@/components/dashboard";
import { ProblemTime } from "@/components/problem-time";
import { formatMinutes } from "@/lib/problem-time";
import { Markdown } from "@/components/markdown";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

type Props = { params: Promise<{ number: string }> };

const TRACK_LABEL = { backend: "SDE-2 backend", frontend: "SDE-2 frontend", fde: "Forward deployed engineer" };

/** How the round usually runs, shown under the question. */
const formatOf = (minutes: number) =>
  `${formatMinutes(minutes)}. Ask your clarifying questions first, get the main flow working, then handle the rules. Finish with a short demo or tests that show it works.`;

export const metadata: Metadata = { title: "LLD problem" };

export default function LldProblemPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Problem params={params} />
    </Suspense>
  );
}

async function Problem({ params }: Props) {
  const { number } = await params;
  if (!/^\d+$/.test(number)) notFound();
  const [problem, solution] = await Promise.all([
    orNotFound(api.designProblem("lld", Number(number))),
    api.lldSolution(Number(number)),
  ]);
  const projectPath = problem.sessions.find((s) => s.projectPath)?.projectPath;

  return (
    <div className="flex flex-col gap-6">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/lld" />}>LLD</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{TRACK_LABEL[problem.track]}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          <span className="text-muted-foreground tabular-nums">{problem.number}.</span> {problem.name}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge tone={STATUS[problem.status].tone}>{STATUS[problem.status].label}</StatusBadge>
          {problem.tier && <StatusBadge>{problem.tier}</StatusBadge>}
          {problem.plannedWeek && <StatusBadge>Week {problem.plannedWeek}</StatusBadge>}
          <div className="ml-auto">
            {solution.length > 0 ? (
              <Link href={`/lld/${problem.number}/code_editor`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                <Code data-icon="inline-start" aria-hidden="true" /> Solution
              </Link>
            ) : (
              <span className="text-sm text-muted-foreground">No solution yet</span>
            )}
          </div>
        </div>
        <div className="mt-2">
          <ProblemTime
            item={{ kind: "lld", number: problem.number }}
            expected={problem.expectedMinutes}
            taken={problem.timeTakenMinutes}
            solved={problem.status === "practised" || problem.status === "interview-ready"}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>The question</CardTitle>
        </CardHeader>
        <CardContent>
          {problem.questionMd ? (
            <>
              <Markdown>{problem.questionMd}</Markdown>
              <p className="mt-4 border-t pt-4 text-sm text-muted-foreground">{formatOf(problem.expectedMinutes)}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              No question written yet.{problem.notes && ` Scope: ${problem.notes.replace(/^Scope: /, "")}`}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>About this question</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm md:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">What it tests</dt>
              <dd className="mt-0.5">
                {/* Folded: an interviewer wouldn't name the pattern for you */}
                <details>
                  <summary className="cursor-pointer text-muted-foreground">Show (gives away the approach)</summary>
                  <p className="mt-1">{problem.testing}</p>
                </details>
              </dd>
            </div>
            {problem.askedAt && (
              <div>
                <dt className="text-xs text-muted-foreground">Asked</dt>
                <dd className="mt-0.5">
                  <Markdown>{problem.askedAt}</Markdown>
                </dd>
              </div>
            )}
            {projectPath && (
              <div>
                <dt className="text-xs text-muted-foreground">Your project</dt>
                <dd className="mt-0.5">
                  <Link href={`/doc/source/${projectPath}/README.md`} className="underline">
                    README
                  </Link>
                </dd>
              </div>
            )}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your sessions ({problem.sessions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {problem.sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not practised yet. Give it {formatMinutes(problem.expectedMinutes)} before opening the solution.</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {problem.sessions.map((s) => (
                <li key={s.number} className="flex flex-col gap-1 py-3 text-sm first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular-nums">{s.date}</span>
                    <StatusBadge tone={VERDICT[s.verdict].tone}>{VERDICT[s.verdict].label}</StatusBadge>
                    {s.timeSpent && <span className="text-xs text-muted-foreground">{s.timeSpent}</span>}
                  </div>
                  <Markdown>{s.task}</Markdown>
                  {s.mainIssue && (
                    <div className="text-muted-foreground">
                      <Markdown>{s.mainIssue}</Markdown>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
