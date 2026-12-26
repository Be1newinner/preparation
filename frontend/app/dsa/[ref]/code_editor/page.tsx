import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api, orNotFound } from "@/lib/api";
import { dsaSolutionFiles, EXPLANATION_PATH } from "@/lib/dsa-solution-files";
import { CodeEditor } from "@/components/code-editor";
import { PageSkeleton } from "@/components/dashboard";
import { Markdown } from "@/components/markdown";
import { RevealSolution } from "@/components/reveal-solution";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Props = { params: Promise<{ ref: string }> };

export const metadata: Metadata = { title: "DSA solution" };

export default function DsaCodeEditorPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Solution params={params} />
    </Suspense>
  );
}

async function Solution({ params }: Props) {
  const { ref } = await params;
  const problem = await orNotFound(api.problem(ref));
  if (!problem.solutionMd || !problem.lcNumber) notFound();
  const title = `LC ${problem.lcNumber} · ${problem.title}`;

  if (problem.status !== "Cleared" && !problem.solutionShownAt) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <RevealSolution lcNumber={problem.lcNumber} />
          <Link href={`/dsa/${ref}`} className="text-sm underline">
            Back to the problem
          </Link>
        </CardContent>
      </Card>
    );
  }

  const files = dsaSolutionFiles(problem.solutionMd);
  return (
    <CodeEditor
      title={title}
      backHref={`/dsa/${ref}`}
      files={files}
      initialPaths={files.map((f) => f.path)}
      isExplorerInitiallyOpen={false}
      previews={{ [EXPLANATION_PATH]: <Markdown>{problem.solutionMd}</Markdown> }}
    />
  );
}
