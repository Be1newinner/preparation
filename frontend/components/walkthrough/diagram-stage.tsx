"use client";

import { useEffect, useMemo, useRef } from "react";
import { useMermaid } from "@/components/mermaid-diagram";
import { cn } from "@/lib/utils";

/**
 * The finished design (section 5's diagram) on graph paper, with two extras the plain diagram
 * lacks: boxes can be clicked (onSelect), and `stepOf` + `current` fade out what a build step
 * hasn't reached yet and mark what it just added with the highlighter.
 */
export function DiagramStage({
  source,
  stepOf,
  current,
  selected,
  onSelect,
  label,
  maxHeight = 520,
  className,
}: {
  source: string;
  /** node id → the build step index that introduces it */
  stepOf?: Record<string, number>;
  /** the build step being shown; omit to show everything */
  current?: number;
  selected?: string | null;
  onSelect?: (nodeId: string) => void;
  label: string;
  /** Tall diagrams shrink to this height (px) instead of running off the screen */
  maxHeight?: number;
  className?: string;
}) {
  const { svg, error } = useMermaid(source);
  const ref = useRef<HTMLDivElement>(null);
  const ids = useMemo(() => Object.keys(stepOf ?? {}), [stepOf]);

  // Tag nodes and edges once per render of the SVG, then restyle them per step/selection
  useEffect(() => {
    const root = ref.current;
    if (!root || !svg) return;
    const el = root.querySelector("svg");
    const box = el?.viewBox.baseVal;
    if (el && box?.width && box.height) {
      el.style.maxWidth = `${Math.min(box.width, (maxHeight * box.width) / box.height)}px`;
      el.style.width = "100%";
    }
    const known = new Set(ids);
    const stateOf = (id: string | undefined) => {
      if (!id || current === undefined || !stepOf || stepOf[id] === undefined) return "shown";
      return stepOf[id] > current ? "hidden" : stepOf[id] === current ? "new" : "shown";
    };

    for (const node of root.querySelectorAll<SVGGElement>("g.node")) {
      const id = node.id.match(/flowchart-(.+)-\d+$/)?.[1];
      if (!id) continue;
      known.add(id);
      node.dataset.nodeId = id;
      node.dataset.state = stateOf(id);
      node.dataset.selected = String(id === selected);
      if (onSelect) {
        node.setAttribute("role", "button");
        node.setAttribute("tabindex", node.dataset.state === "hidden" ? "-1" : "0");
        node.setAttribute("aria-label", `${node.textContent?.trim() ?? id}: show what it does`);
      }
    }

    // Edge ids look like L_<from>_<to>_<n>; ids may contain "_", so split against known node ids
    const ends = (dataId: string) => {
      const body = dataId.replace(/^L_/, "").replace(/_\d+$/, "");
      for (const from of known) {
        if (body.startsWith(`${from}_`) && known.has(body.slice(from.length + 1))) return [from, body.slice(from.length + 1)];
      }
      return null;
    };
    const edgeState = (dataId: string | null | undefined) => {
      const pair = dataId ? ends(dataId) : null;
      if (!pair) return "shown";
      const [a, b] = pair.map(stateOf);
      if (a === "hidden" || b === "hidden") return "hidden";
      return a === "new" || b === "new" ? "new" : "shown";
    };
    for (const edge of root.querySelectorAll<SVGPathElement>("path[data-id]")) edge.dataset.state = edgeState(edge.dataset.id);
    for (const label of root.querySelectorAll<SVGGElement>("g.edgeLabel")) {
      label.dataset.state = edgeState(label.querySelector("[data-id]")?.getAttribute("data-id"));
    }
  }, [svg, ids, stepOf, current, selected, onSelect, maxHeight]);

  const pick = (target: EventTarget) => {
    const node = (target as Element).closest?.("g.node") as SVGGElement | null;
    if (node?.dataset.nodeId && node.dataset.state !== "hidden") onSelect?.(node.dataset.nodeId);
  };

  if (error) {
    return <p className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">The diagram has a syntax error.</p>;
  }
  return (
    <div className={cn("graph-paper relative rounded-xl border shadow-paper", className)}>
      {!svg && <div className="h-72 animate-pulse" aria-label="Drawing diagram" />}
      {svg && (
        <div
          ref={ref}
          role="group"
          aria-label={label}
          data-interactive={Boolean(onSelect)}
          className="diagram-stage flex justify-center p-5 md:p-7 [&_svg]:h-auto"
          onClick={(e) => pick(e.target)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              pick(e.target);
            }
          }}
          // mermaid.render with securityLevel "strict" returns sanitized SVG
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      )}
    </div>
  );
}
