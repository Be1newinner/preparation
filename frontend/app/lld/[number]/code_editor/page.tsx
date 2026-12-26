import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api, orNotFound } from "@/lib/api";
import { runLldSolution } from "@/app/lld/actions";
import { CodeEditor } from "@/components/code-editor";
import { PageSkeleton } from "@/components/dashboard";
import { Markdown } from "@/components/markdown";

type Props = { params: Promise<{ number: string }> };

export const metadata: Metadata = { title: "LLD solution" };

export default function LldCodeEditorPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Solution params={params} />
    </Suspense>
  );
}

async function Solution({ params }: Props) {
  const { number } = await params;
  if (!/^\d+$/.test(number)) notFound();
  const [problem, files] = await Promise.all([
    orNotFound(api.designProblem("lld", Number(number))),
    api.lldSolution(Number(number)),
  ]);
  const readme = files.find((f) => f.path.endsWith("/README.md"));
  if (!readme) notFound();

  const hasPython = files.some((f) => f.path.endsWith("/python/demo.py"));

  return (
    <CodeEditor
      title={problem.name}
      backHref={`/lld/${problem.number}`}
      files={files}
      onRun={runLldSolution.bind(null, problem.number)}
      runLanguages={hasPython ? ["python", "typescript"] : ["typescript"]}
      initialPaths={[readme.path]}
      previews={{ [readme.path]: <Markdown>{readme.content}</Markdown> }}
    />
  );
}
