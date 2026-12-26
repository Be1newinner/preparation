"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Markdown } from "@/components/markdown";
import { BuildSteps } from "@/components/walkthrough/build-steps";
import { DiagramStage } from "@/components/walkthrough/diagram-stage";
import { EstimationCalculator } from "@/components/walkthrough/estimation-calculator";
import { elapsedAt, useWalkthroughProgress } from "@/components/walkthrough/progress";
import { RatingDot, RecallGate } from "@/components/walkthrough/recall-gate";
import {
  assignNodesToSteps,
  diagramNodes,
  estimationDefaults,
  partFor,
  recallPrompt,
  stepText,
  type Walkthrough,
  type WalkthroughSection,
} from "@/lib/walkthrough";
import { cn } from "@/lib/utils";

const INTERVIEW_MS = 45 * 60_000;

const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/**
 * The graphic, step-through version of a 45-minute walkthrough: an interview timeline with a
 * mock clock, one section at a time behind a recall check, the high-level diagram with
 * clickable boxes, the design built step by step, and live estimation numbers (HLD).
 */
export function WalkthroughView({
  docId,
  walkthrough,
  content,
  track,
  basePath,
}: {
  docId: string;
  walkthrough: Walkthrough;
  /** Full markdown, for reading the calculator's starting numbers */
  content: string;
  track: "hld" | "fsd";
  basePath?: string;
}) {
  const { sections, build, finalDiagram } = walkthrough;
  const { progress, rate, setAnswer, timer } = useWalkthroughProgress(docId);
  const [active, setActive] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const running = progress.timer.startedAt !== null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  const elapsed = elapsedAt(progress.timer, running ? now : 0);

  // Where the clock says you should be: the section whose time slot holds `elapsed`
  const scheduleIndex = useMemo(() => {
    let acc = 0;
    for (let i = 0; i < sections.length; i++) {
      acc += sections[i].minutes * 60_000;
      if (sections[i].minutes > 0 && elapsed < acc) return i;
    }
    return sections.length - 1;
  }, [sections, elapsed]);
  const started = elapsed > 0;
  const behind = started && scheduleIndex > active && sections[scheduleIndex].minutes > 0;

  // Diagram data, shared by section 5 (explore) and 5b (build)
  const nodes = useMemo(() => (finalDiagram ? diagramNodes(finalDiagram) : []), [finalDiagram]);
  const stepOf = useMemo(() => {
    if (!build) return {};
    const first = build.steps[0]?.n === 0 ? 1 : 0;
    return Object.fromEntries(assignNodesToSteps(nodes, build.steps.map(stepText), first));
  }, [build, nodes]);
  const defaults = useMemo(() => estimationDefaults(content), [content]);

  const section = sections[active];
  const go = (i: number) => {
    setActive(i);
    document.getElementById("walkthrough-section")?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      {/* Interview timeline + mock clock */}
      <aside className="min-w-0 lg:sticky lg:top-16 lg:self-start">
        <div className="rounded-xl border bg-card p-4 shadow-paper">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Timer className="size-3.5" aria-hidden="true" /> Mock interview
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">45 min</span>
          </div>
          <p
            className={cn(
              "font-heading mt-1 text-[2.6rem] leading-none font-medium tabular-nums",
              elapsed > INTERVIEW_MS && "text-destructive"
            )}
            aria-live="off"
          >
            {clock(elapsed)}
          </p>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            <div className="h-full bg-primary transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (elapsed / INTERVIEW_MS) * 100)}%` }} />
          </div>
          <div className="mt-3 flex gap-1.5">
            {running ? (
              <Button size="sm" variant="outline" onClick={timer.pause} className="flex-1">
                <Pause /> Pause
              </Button>
            ) : (
              <Button size="sm" onClick={timer.start} className="flex-1">
                <Play /> {started ? "Resume" : "Start the clock"}
              </Button>
            )}
            {started && (
              <Button size="icon-sm" variant="ghost" onClick={timer.reset} aria-label="Reset the clock" title="Reset the clock">
                <RotateCcw />
              </Button>
            )}
          </div>
          {started && (
            <p className={cn("mt-2 text-xs", behind ? "text-warning" : "text-muted-foreground")}>
              {behind ? `Behind: the clock is at ${sections[scheduleIndex].title}. Move on.` : `On time: ${sections[scheduleIndex].title}.`}
            </p>
          )}
        </div>

        <nav aria-label="Interview sections" className="mt-4">
          <ol className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {sections.map((s, i) => (
              <li key={s.key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-current={i === active ? "step" : undefined}
                  className={cn(
                    "group flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted",
                    i === active && "bg-muted"
                  )}
                >
                  <span className="w-5 font-mono text-xs text-muted-foreground tabular-nums">{s.key}</span>
                  <span className={cn("min-w-0 flex-1 truncate", i === active ? "font-medium" : "text-muted-foreground group-hover:text-foreground")}>
                    <span className={i === active ? "hl" : undefined}>{shortTitle(s)}</span>
                  </span>
                  <span className="hidden text-xs text-muted-foreground tabular-nums lg:inline">{s.timeLabel ? `${s.timeLabel}′` : ""}</span>
                  <RatingDot rating={progress.ratings[s.key]} className="hidden lg:inline-block" />
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </aside>

      {/* The section */}
      <section id="walkthrough-section" className="min-w-0 scroll-mt-20" aria-labelledby="walkthrough-section-title">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-muted-foreground tabular-nums">
              Part {section.key}
              {section.timeLabel ? ` · ${section.timeLabel} min` : " · practise drawing part 5"}
            </p>
            <h2 id="walkthrough-section-title" className="font-heading mt-1 text-[2rem] leading-tight font-medium tracking-[-0.01em]">
              {section.title}
            </h2>
          </div>
        </header>

        <SectionBody
          key={section.key}
          section={section}
          walkthrough={walkthrough}
          track={track}
          basePath={basePath}
          nodes={nodes}
          stepOf={stepOf}
          defaults={defaults}
          progress={progress}
          onAnswer={setAnswer}
          onRate={rate}
        />

        <nav className="mt-10 flex items-center justify-between gap-3 border-t pt-4" aria-label="Section navigation">
          {active > 0 ? (
            <Button variant="ghost" onClick={() => go(active - 1)}>
              <ChevronLeft /> {shortTitle(sections[active - 1])}
            </Button>
          ) : (
            <span />
          )}
          {active < sections.length - 1 && (
            <Button variant="outline" onClick={() => go(active + 1)}>
              Next: {shortTitle(sections[active + 1])} <ChevronRight />
            </Button>
          )}
        </nav>
      </section>
    </div>
  );
}

/** "Build the HLD step by step" → "Build it step by step"; others as they are */
function shortTitle(s: WalkthroughSection) {
  return s.key === "5b" ? "Build it step by step" : s.title;
}

function SectionBody({
  section,
  walkthrough,
  track,
  basePath,
  nodes,
  stepOf,
  defaults,
  progress,
  onAnswer,
  onRate,
}: {
  section: WalkthroughSection;
  walkthrough: Walkthrough;
  track: "hld" | "fsd";
  basePath?: string;
  nodes: ReturnType<typeof diagramNodes>;
  stepOf: Record<string, number>;
  defaults: ReturnType<typeof estimationDefaults>;
  progress: ReturnType<typeof useWalkthroughProgress>["progress"];
  onAnswer: (key: string, text: string) => void;
  onRate: ReturnType<typeof useWalkthroughProgress>["rate"];
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const gate = (children: ReactNode) => (
    <RecallGate
      prompt={recallPrompt(section)}
      answer={progress.answers[section.key] ?? ""}
      onAnswer={(t) => onAnswer(section.key, t)}
      rating={progress.ratings[section.key]}
      onRate={(r) => onRate(section.key, r)}
    >
      {children}
    </RecallGate>
  );

  // 5b: the design builds step by step (each step has its own recall check)
  if (section.key === "5b" && walkthrough.build) {
    return (
      <div className="flex flex-col gap-5">
        {walkthrough.build.intro && (
          <div className="text-muted-foreground">
            <Markdown basePath={basePath}>{walkthrough.build.intro}</Markdown>
          </div>
        )}
        <BuildSteps
          build={walkthrough.build}
          diagram={walkthrough.finalDiagram}
          nodes={nodes}
          stepOf={stepOf}
          basePath={basePath}
          progress={progress}
          onAnswer={onAnswer}
          onRate={onRate}
        />
      </div>
    );
  }

  // 5: the finished design, explorable box by box
  if (section.key === "5" && walkthrough.finalDiagram) {
    const node = selected ? nodes.find((n) => n.id === selected) : null;
    const part = node ? partFor(node, walkthrough.build?.parts ?? []) : null;
    const step = node && walkthrough.build ? walkthrough.build.steps[stepOf[node.id]] : null;
    return gate(
      <div className="flex flex-col gap-5">
        <DiagramStage source={walkthrough.finalDiagram} selected={selected} onSelect={setSelected} maxHeight={880} label="The finished design" />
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
              {step && <p className="mt-1 text-muted-foreground">Comes in at step {step.n} of the build: {step.title}</p>}
            </>
          ) : (
            <p className="text-muted-foreground">Click a box to see what it does and which step of the build adds it.</p>
          )}
        </div>
        <Markdown basePath={basePath}>{section.md.replace(/```mermaid\n[\s\S]*?```/, "")}</Markdown>
      </div>
    );
  }

  // 6: one recall check per deep dive
  if (section.key === "6" && walkthrough.deepDives) {
    const { intro, items } = walkthrough.deepDives;
    return (
      <div className="flex flex-col gap-6">
        {intro && <Markdown basePath={basePath}>{intro}</Markdown>}
        <p className="text-sm text-muted-foreground">In the interview you pick three. Try each one from memory, then open it.</p>
        {items.map((d) => {
          const key = `dive:${d.letter}`;
          return (
            <article key={d.letter} className="rounded-xl border bg-card p-5 shadow-paper">
              <h3 className="font-heading mb-3 flex items-baseline gap-2 text-xl font-medium">
                <span className="font-mono text-sm text-muted-foreground">{d.letter}</span> {d.title}
              </h3>
              <RecallGate
                compact
                prompt={`How would you handle ${d.title.charAt(0).toLowerCase()}${d.title.slice(1)}?`}
                revealLabel="Open the deep dive"
                answer={progress.answers[key] ?? ""}
                onAnswer={(t) => onAnswer(key, t)}
                rating={progress.ratings[key]}
                onRate={(r) => onRate(key, r)}
              >
                <Markdown basePath={basePath}>{d.md}</Markdown>
              </RecallGate>
            </article>
          );
        })}
      </div>
    );
  }

  // 2: the numbers, then (HLD) the calculator
  if (section.key === "2") {
    return gate(
      <div className="flex flex-col gap-6">
        <Markdown basePath={basePath}>{section.md}</Markdown>
        {track === "hld" && (
          <div>
            <h3 className="font-heading mb-1 text-xl font-medium">Play with the numbers</h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Move a slider and watch which result changes. Interviewers often ask &quot;what if traffic is 10× higher?&quot;
            </p>
            <EstimationCalculator defaults={defaults} />
          </div>
        )}
      </div>
    );
  }

  return gate(<Markdown basePath={basePath}>{section.md}</Markdown>);
}
