import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api } from "@/lib/api";
import { Markdown } from "@/components/markdown";
import { PageHeader, PageSkeleton, StatusBadge } from "@/components/dashboard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "DSA learnings" };

export default function LearningsPage() {
  return (
    <>
      <PageHeader
        title="DSA learnings"
        description="Each kind of mistake: the mistake → why it happened → the rule → how I overcame it"
      />
      <Suspense fallback={<PageSkeleton />}>
        <Learnings />
      </Suspense>
    </>
  );
}

async function Learnings() {
  const learnings = await api.learnings();
  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
      <nav className="lg:sticky lg:top-20 lg:self-start">
        <ol className="flex flex-col gap-0.5 text-sm">
          {learnings.map((l) => (
            <li key={l.number}>
              <a href={`#s${l.number}`} className="flex gap-2 rounded-md px-2 py-1 hover:bg-muted">
                <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">{l.number}</span>
                <span className="line-clamp-2">{l.title.replace(/\$/g, "")}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="flex min-w-0 flex-col gap-6">
        {learnings.map((l) => (
          <Card key={l.number} id={`s${l.number}`} className="scroll-mt-20">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                <span className="text-muted-foreground">§{l.number}</span>
                <Markdown>{l.title}</Markdown>
                {l.repeatCount > 1 && <StatusBadge tone="warning">repeated {l.repeatCount}×</StatusBadge>}
              </CardTitle>
              {l.lcRefs.length > 0 && (
                <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
                  Mentions:
                  {l.lcRefs.map((lc) => (
                    <Link key={lc} href={`/dsa/${lc}`} className="hover:underline">
                      LC {lc}
                    </Link>
                  ))}
                </div>
              )}
            </CardHeader>
            <CardContent>
              <Markdown>{l.bodyMd}</Markdown>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
