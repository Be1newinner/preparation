"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MousePointerClick } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/markdown";
import { MermaidSvg } from "@/components/mermaid-diagram";
import { DiagramStage } from "@/components/walkthrough/diagram-stage";
import { RecallGate, RatingDot } from "@/components/walkthrough/recall-gate";
import type { Rating, WalkthroughProgress } from "@/components/walkthrough/progress";
import { partFor, type DiagramNode, type Walkthrough } from "@/lib/walkthrough";
import { cn } from "@/lib/utils";

type Build = NonNullable<Walkthrough["build"]>;

/**
 * Section 5b as a stepper: the finished diagram builds up one step at a time (boxes a step
 * hasn't reached are ghosts, new ones are highlighted), each step asks "what breaks next?"
 * before showing it, and clicking a box explains why it exists.
 */
export function BuildSteps({
  build,
  diagram,
  nodes,
  stepOf,
  basePath,
  progress,
  onAnswer,
  onRate,
}: {
  build: Build;
  diagram: string | null;
  nodes: DiagramNode[];
  stepOf: Record<string, number>;
  basePath?: string;
  progress: WalkthroughProgress;
  onAnswer: (key: string, text: string) => void;
  onRate: (key: string, rating: Rating) => void;
}) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const step = build.steps[index];
  const last = index === build.steps.length - 1;
  const key = `step:${step.n}`;
  const added = nodes.filter((n) => stepOf[n.id] === index);

  const node = selected ? nodes.find((n) => n.id === selected) : null;
  const nodeStep = node ? build.steps[stepOf[node.id]] : null;
  const part = useMemo(() => (node ? partFor(node, build.parts) : null), [node, build.parts]);

  const go = (i: number) => {
    setIndex(i);
    setSelected(null);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Step rail */}
      <ol className="flex flex-wrap gap-1.5" aria-label="Build steps">
        {build.steps.map((s, i) => (
          <li key={s.n}>
            <button
              type="button"
              onClick={() => go(i)}
              aria-current={i === index ? "step" : undefined}
              className={cn(
                "flex h-8 items-center gap-2 rounded-md border px-2.5 text-sm transition-colors",
                i === index ? "border-foreground/25 bg-card font-medium shadow-paper" : "text-muted-foreground hover:bg-muted",
                i < index && "text-foreground"
              )}
            >
              <span className="font-mono text-xs tabular-nums">{s.n}</span>
              <RatingDot rating={progress.ratings[`step:${s.n}`]} />
            </button>
          </li>
        ))}
      </ol>

      <article className="min-w-0">
        <p className="font-mono text-xs text-muted-foreground tabular-nums">
          Step {step.n} of {build.steps[build.steps.length - 1].n}
        </p>
        <h3 className="font-heading mt-1 text-[1.6rem] leading-tight font-medium">{sentence(step.title)}</h3>
        {step.md && (
          <div className="mt-2 max-w-[68ch]">
            <Markdown basePath={basePath}>{step.md}</Markdown>
          </div>
        )}
      </article>

      <div className="flex min-w-0 flex-col gap-3">
        {diagram ? (
          <DiagramStage
            source={diagram}
            stepOf={stepOf}
            current={index}
            selected={selected}
            onSelect={setSelected}
            maxHeight={640}
            label={`Design after step ${step.n}`}
          />
        ) : step.mermaid ? (
          <div className="graph-paper rounded-xl border p-6 shadow-paper">
            <MermaidSvg code={step.mermaid} title={`Step ${step.n}`} />
          </div>
        ) : null}
        <div className="rounded-lg border bg-card px-4 py-3 text-sm">
          {node ? (
            <>
              <p className="font-heading text-lg leading-tight font-medium">{node.name}</p>
              {node.label !== node.name && <p className="text-muted-foreground">{node.label}</p>}
              {part && (
                <p className="mt-2">
                  <span className="hl font-medium">Solves:</span> {part.problem}
                </p>
              )}
              {nodeStep && (
                <p className="mt-1 text-muted-foreground">
                  Added in step {nodeStep.n}: {sentence(nodeStep.title)}
                </p>
              )}
            </>
          ) : (
            <p className="flex items-start gap-2 text-muted-foreground">
              <MousePointerClick className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                {added.length > 0 ? (
                  <>
                    This step adds <span className="hl text-foreground">{added.map((n) => n.name).join(", ")}</span>. Click any box to see why it&apos;s there.
                  </>
                ) : (
                  "This step changes how existing boxes work. Click any box to see why it's there."
                )}
              </span>
            </p>
          )}
        </div>
        {step.mermaid && diagram && (
          <details className="rounded-lg border bg-card px-4 py-2 text-sm">
            <summary className="cursor-pointer text-muted-foreground">What you draw on the board at this step</summary>
            <div className="graph-paper mt-2 rounded-md p-4">
              <MermaidSvg code={step.mermaid} title={`Step ${step.n} sketch`} />
            </div>
          </details>
        )}
      </div>

      {step.breaks ? (
        <RecallGate
          key={key}
          compact
          prompt="What breaks next?"
          revealLabel="Show what breaks"
          answer={progress.answers[key] ?? ""}
          onAnswer={(t) => onAnswer(key, t)}
          rating={progress.ratings[key]}
          onRate={(r) => onRate(key, r)}
        >
          <p className="rounded-lg border-l-2 border-destructive/70 bg-destructive/[0.06] px-4 py-3 text-[0.95rem]">
            <span className="font-medium">Breaks: </span>
            {step.breaks}
          </p>
        </RecallGate>
      ) : last ? (
        <Parts build={build} />
      ) : null}

      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" onClick={() => go(index - 1)} disabled={index === 0}>
          <ChevronLeft /> Back
        </Button>
        <Button onClick={() => go(index + 1)} disabled={last}>
          {last ? "Design complete" : `Step ${build.steps[index + 1].n}`} <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

/** "the read path" → "The read path" */
const sentence = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function Parts({ build }: { build: Build }) {
  return (
    <div className="flex flex-col gap-4">
      {build.parts.length > 0 && (
        <div className="overflow-hidden rounded-lg border">
          <p className="border-b bg-muted/60 px-4 py-2 text-xs font-medium text-muted-foreground">Every box and the problem it solves</p>
          <dl className="divide-y">
            {build.parts.map((p) => (
              <div key={p.name} className="grid gap-1 px-4 py-2.5 text-sm sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:gap-4">
                <dt className="font-medium">{p.name}</dt>
                <dd className="text-muted-foreground">{p.problem}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {build.selfCheck && (
        <p className="rounded-lg bg-highlight/25 px-4 py-3 text-sm dark:bg-highlight/12">
          <span className="font-medium">Self-check: </span>
          {build.selfCheck}
        </p>
      )}
    </div>
  );
}
