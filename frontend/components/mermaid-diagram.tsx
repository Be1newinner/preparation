"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Brain, Code2, Expand, PencilRuler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DiagramViewer, enterFullScreen } from "@/components/diagram-viewer";
import { boardsApi, titleNear, trackForPath, type BoardMode } from "@/lib/boards-client";

type Mermaid = typeof import("mermaid").default;
let loading: Promise<Mermaid> | null = null;

/** Mermaid is ~1 MB, so it loads only when a page has a diagram, and only once. */
function loadMermaid(): Promise<Mermaid> {
  loading ??= import("mermaid").then((m) => m.default);
  return loading;
}

/** A CSS colour token (any syntax, e.g. oklch) as #rrggbb: Mermaid's colour maths only reads hex/rgb. */
function tokenHex(name: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888";
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return "#888888";
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Diagrams drawn in the app's own ink and paper (globals.css tokens), light or dark. */
function themeVariables(dark: boolean) {
  const card = tokenHex("--card");
  const ink = tokenHex("--foreground");
  const muted = tokenHex("--muted");
  const line = tokenHex("--muted-foreground");
  return {
    darkMode: dark,
    background: card,
    fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui",
    fontSize: "14px",
    primaryColor: card,
    primaryTextColor: ink,
    primaryBorderColor: line,
    secondaryColor: muted,
    tertiaryColor: muted,
    lineColor: line,
    textColor: ink,
    mainBkg: card,
    nodeBorder: line,
    clusterBkg: muted,
    clusterBorder: tokenHex("--border"),
    edgeLabelBackground: card,
    titleColor: ink,
    actorBkg: card,
    actorBorder: line,
    signalColor: ink,
    noteBkgColor: tokenHex("--highlight"),
    noteTextColor: tokenHex("--highlight-foreground"),
  };
}

/** Mermaid source → sanitized SVG markup. Re-renders when the theme flips. */
export function useMermaid(code: string): { svg: string | null; error: string | null } {
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { resolvedTheme } = useTheme();
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function draw() {
      try {
        const mermaid = await loadMermaid();
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          themeVariables: themeVariables(resolvedTheme === "dark"),
          fontFamily: "inherit",
          flowchart: { htmlLabels: true, curve: "basis" },
        });
        const { svg } = await mermaid.render(id, code);
        if (!cancelled) {
          setSvg(svg);
          setError(null);
        }
      } catch (e) {
        // A failed render leaves its scratch node in <body>
        document.getElementById(`d${id}`)?.remove();
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    }
    // Wait for the source to settle: a diagram streaming into the chat changes on every chunk
    const timer = setTimeout(draw, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [code, id, resolvedTheme]);

  return { svg, error };
}

/**
 * Renders Mermaid source to SVG, with a full-screen viewer (zoom, pan) behind the corner
 * button or a double-click. `fullScreen` lets a parent open the viewer from its own button.
 */
export function MermaidSvg({
  code,
  title,
  className,
  fullScreen,
  onFullScreenChange,
}: {
  code: string;
  title?: string;
  className?: string;
  fullScreen?: boolean;
  onFullScreenChange?: (open: boolean) => void;
}) {
  const { svg, error } = useMermaid(code);
  const [ownOpen, setOwnOpen] = useState(false);
  const open = fullScreen ?? ownOpen;
  const setOpen = useCallback(
    (v: boolean) => {
      if (v) enterFullScreen();
      if (onFullScreenChange) onFullScreenChange(v);
      else setOwnOpen(v);
    },
    [onFullScreenChange]
  );
  const close = useCallback(() => setOpen(false), [setOpen]);

  if (error)
    return (
      <div className="not-prose rounded-lg border border-destructive/40 p-3 text-sm">
        <p className="mb-2 font-medium text-destructive">Diagram has a syntax error</p>
        <pre className="overflow-x-auto whitespace-pre-wrap text-xs text-muted-foreground">{error}</pre>
        <pre className="mt-2 overflow-x-auto rounded bg-muted p-2 text-xs">{code}</pre>
      </div>
    );
  if (!svg) return <div className="h-40 animate-pulse rounded-lg bg-muted" aria-label="Drawing diagram" />;
  return (
    <div className="group/diagram relative">
      <div
        className={className ?? "flex justify-center [&_svg]:h-auto [&_svg]:max-w-full"}
        role="img"
        aria-label={title ?? "Diagram"}
        title="Double-click for full screen"
        onDoubleClick={() => setOpen(true)}
        // mermaid.render with securityLevel "strict" returns sanitized SVG
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <Button
        variant="outline"
        size="icon-sm"
        className="absolute top-0 right-0 bg-card/90 opacity-0 transition-opacity duration-150 group-hover/diagram:opacity-100 focus-visible:opacity-100"
        onClick={() => setOpen(true)}
        aria-label="View full screen"
        title="Full screen"
      >
        <Expand />
      </Button>
      {open && <DiagramViewer svg={svg} title={title} onClose={close} />}
    </div>
  );
}

/**
 * A ```mermaid block in a page: the diagram, plus two ways onto a whiteboard: edit a copy, or
 * draw it from memory with the diagram kept as the hidden answer.
 */
export function MermaidDiagram({ code }: { code: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const ref = useRef<HTMLDivElement>(null);
  const [showSource, setShowSource] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [title, setTitle] = useState<string>();
  useEffect(() => setTitle(titleNear(ref.current)), []);
  const [busy, setBusy] = useState<BoardMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open(mode: BoardMode) {
    setBusy(mode);
    setError(null);
    try {
      const track = trackForPath(pathname);
      const title = (mode === "recall" ? "Recall: " : "") + titleNear(ref.current);
      const board = await boardsApi.create({ title, track, mode, sourceKey: pathname, reference: code });
      router.push(`/${track}/boards/${board.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  return (
    <figure ref={ref} className="not-prose my-6 rounded-xl border bg-card p-4">
      <MermaidSvg code={code} title={title} fullScreen={fullScreen} onFullScreenChange={setFullScreen} />
      {showSource && <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs">{code}</pre>}
      <figcaption className="mt-3 flex flex-wrap items-center justify-end gap-1 border-t pt-3">
        {error && <span className="mr-auto text-xs text-destructive">{error}</span>}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            enterFullScreen();
            setFullScreen(true);
          }}
        >
          <Expand /> Full screen
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setShowSource((s) => !s)} aria-pressed={showSource}>
          <Code2 /> {showSource ? "Hide source" : "Source"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => open("copy")} disabled={busy !== null}>
          <PencilRuler /> {busy === "copy" ? "Opening…" : "Edit on a board"}
        </Button>
        <Button variant="outline" size="sm" onClick={() => open("recall")} disabled={busy !== null}>
          <Brain /> {busy === "recall" ? "Opening…" : "Draw from memory"}
        </Button>
      </figcaption>
    </figure>
  );
}
