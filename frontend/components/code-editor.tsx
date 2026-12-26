"use client";

import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, BookOpen, ChevronRight, Code, FileCode, FileText, Files, Lock, Maximize2, Minimize2, Play, X } from "lucide-react";
import { enterFullScreen } from "@/components/diagram-viewer";
import type { SolutionFile, SolutionLanguage, SolutionRun } from "@/lib/api";
import { buildFileTree, type TreeFolder } from "@/lib/file-tree";
import { cn } from "@/lib/utils";

const MonacoView = dynamic(() => import("@/components/monaco-view"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" aria-label="Loading editor" />,
});

const LANGUAGE_LABELS: Record<string, string> = { ts: "TypeScript", tsx: "TypeScript", js: "JavaScript", py: "Python", md: "Markdown", css: "CSS", json: "JSON" };
const languageLabel = (path: string) => LANGUAGE_LABELS[path.split(".").pop() ?? ""] ?? "Text";
const fileName = (path: string) => path.split("/").pop()!;

function FileIcon({ path }: { path: string }) {
  const Icon = path.endsWith(".md") ? FileText : FileCode;
  return <Icon className={cn("size-3.5 shrink-0", path.endsWith(".md") ? "text-muted-foreground" : "text-primary")} aria-hidden="true" />;
}

function Folder({ folder, activePath, onOpen }: { folder: TreeFolder; activePath: string | null; onOpen: (path: string) => void }) {
  return (
    <ul>
      {folder.folders.map((child) => (
        <li key={child.path}>
          <details open className="group/folder">
            <summary className="flex cursor-pointer list-none items-center gap-1 px-2 py-0.5 hover:bg-sidebar-accent">
              <ChevronRight
                className="size-3.5 shrink-0 transition-transform duration-150 [details[open]>summary>&]:rotate-90"
                aria-hidden="true"
              />
              <span className="truncate">{child.name}</span>
            </summary>
            <div className="ml-3.5 border-l">
              <Folder folder={child} activePath={activePath} onOpen={onOpen} />
            </div>
          </details>
        </li>
      ))}
      {folder.files.map((file) => (
        <li key={file.path}>
          <button
            type="button"
            onClick={() => onOpen(file.path)}
            aria-current={file.path === activePath ? "true" : undefined}
            title={file.path}
            className={cn(
              "flex w-full items-center gap-1.5 py-0.5 pr-2 pl-3 text-left",
              file.path === activePath ? "bg-sidebar-accent" : "hover:bg-sidebar-accent",
            )}
          >
            <FileIcon path={file.path} />
            <span className="truncate">{file.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const RUN_LABELS: Record<SolutionLanguage, string> = { typescript: "TypeScript", python: "Python" };

type RunResult = { ok: true; run: SolutionRun } | { ok: false; error: string };

/** The output of the last run, below the code. */
function Terminal({ result, isRunning, onClose }: { result: RunResult | null; isRunning: boolean; onClose: () => void }) {
  const run = result?.ok ? result.run : null;
  const lines = run ? run.output.split("\n") : result && !result.ok ? [result.error] : [];
  const isFailed = !isRunning && result !== null && run?.exitCode !== 0;
  return (
    <section aria-label="Terminal" className="flex h-2/5 min-h-28 shrink-0 flex-col border-t bg-sidebar">
      <div className="flex h-8 shrink-0 items-center gap-3 px-3 text-xs">
        <h2 className="font-sans text-[11px] font-normal tracking-wide uppercase">Terminal</h2>
        <span role="status" className={isRunning ? "text-muted-foreground" : isFailed ? "text-destructive" : "text-success"}>
          {isRunning ? "Running…" : isFailed ? (run?.exitCode == null ? "Stopped" : `Failed, exit code ${run.exitCode}`) : `Passed in ${run?.durationMs} ms`}
        </span>
        <button type="button" aria-label="Close the terminal" onClick={onClose} className="ml-auto rounded p-1 hover:bg-accent">
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      {/* Focusable, so the output can be scrolled with the keyboard */}
      <pre tabIndex={0} className="min-h-0 flex-1 overflow-auto px-3 pb-3 font-mono text-xs leading-5 whitespace-pre-wrap">
        {run && !isRunning && <div className="text-muted-foreground">$ {run.command}</div>}
        {!isRunning &&
          lines.map((line, i) => (
            <div key={i}>
              {line.startsWith("✓") ? (
                <>
                  <span className="text-success">✓</span>
                  {line.slice(1)}
                </>
              ) : (
                line || " "
              )}
            </div>
          ))}
      </pre>
    </section>
  );
}

/** A read-only code reader laid out like VS Code: explorer, tabs, editor, status bar. */
export function CodeEditor({
  title,
  backHref,
  files,
  initialPaths,
  isExplorerInitiallyOpen = true,
  previews,
  onRun,
  runLanguages = [],
}: {
  title: string;
  backHref: string;
  files: SolutionFile[];
  /** Open as tabs from the start; the first one is active. */
  initialPaths: string[];
  isExplorerInitiallyOpen?: boolean;
  /** Rendered markdown by path. These files open as a preview, with a switch to the source. */
  previews: Record<string, ReactNode>;
  /** Runs the main file (a Server Action). */
  onRun?: (language: SolutionLanguage) => Promise<RunResult>;
  /** One Run button each. */
  runLanguages?: SolutionLanguage[];
}) {
  const tree = useMemo(() => buildFileTree(files.map((f) => f.path)), [files]);
  const [openPaths, setOpenPaths] = useState(initialPaths);
  const [activePath, setActivePath] = useState<string | null>(initialPaths[0] ?? null);
  const [isPreview, setIsPreview] = useState(true);
  const [isExplorerOpen, setIsExplorerOpen] = useState(isExplorerInitiallyOpen);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });

  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [isRunning, startRun] = useTransition();

  const run = (language: SolutionLanguage) => {
    if (!onRun) return;
    setIsTerminalOpen(true);
    startRun(async () => {
      try {
        setRunResult(await onRun(language));
      } catch {
        setRunResult({ ok: false, error: "Couldn't reach the app. Is it still running?" });
      }
    });
  };

  // Leaving the browser's full screen (Esc, F11) shrinks the editor too. If the browser refused
  // full screen, the editor only covers the window, and Esc is handled here.
  useEffect(() => {
    if (!isFullScreen) return;
    const onChange = () => {
      if (!document.fullscreenElement) setIsFullScreen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setIsFullScreen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("keydown", onKeyDown);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [isFullScreen]);

  const toggleFullScreen = () => {
    if (!isFullScreen) enterFullScreen();
    setIsFullScreen(!isFullScreen);
  };

  const openFile = (path: string) => {
    if (!files.some((f) => f.path === path)) return;
    setOpenPaths((paths) => (paths.includes(path) ? paths : [...paths, path]));
    setActivePath(path);
  };
  const closeFile = (path: string) => {
    const index = openPaths.indexOf(path);
    const rest = openPaths.filter((p) => p !== path);
    setOpenPaths(rest);
    if (path === activePath) setActivePath(rest[index] ?? rest[index - 1] ?? null);
  };

  const preview = activePath ? previews[activePath] : undefined;
  const isShowingPreview = Boolean(preview) && isPreview;

  return (
    <div
      data-wide-page
      className={cn(
        "flex flex-col overflow-hidden bg-background text-[13px] text-foreground",
        isFullScreen ? "fixed inset-0 z-50" : "h-[calc(100dvh-9.75rem)] min-h-96 rounded-lg border",
      )}
    >
      <div className="flex h-9 shrink-0 items-center gap-2 border-b bg-sidebar px-2">
        <Link href={backHref} aria-label="Back to the problem" className="rounded p-1 hover:bg-accent">
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>
        <button
          type="button"
          aria-label="Toggle the file explorer"
          aria-pressed={isExplorerOpen}
          onClick={() => setIsExplorerOpen((isOpen) => !isOpen)}
          className="rounded p-1 hover:bg-accent"
        >
          <Files className="size-4" aria-hidden="true" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center font-sans text-[13px] font-normal">{title} · Solution</h1>
        <span className="hidden items-center gap-1 pr-1 text-xs opacity-80 sm:flex">
          <Lock className="size-3" aria-hidden="true" /> Read-only
        </span>
        {runLanguages.map((language) => (
          <button
            key={language}
            type="button"
            onClick={() => run(language)}
            disabled={isRunning}
            aria-label={`Run the ${RUN_LABELS[language]} demo`}
            title={`Run the ${RUN_LABELS[language]} demo`}
            className="flex items-center gap-1 rounded px-1.5 py-1 text-xs hover:bg-accent disabled:opacity-50"
          >
            <Play className="size-3.5 fill-current text-success" aria-hidden="true" />
            {runLanguages.length > 1 ? RUN_LABELS[language] : "Run"}
          </button>
        ))}
        <button
          type="button"
          aria-label={isFullScreen ? "Exit full screen" : "Full screen"}
          title={isFullScreen ? "Exit full screen (Esc)" : "Full screen"}
          onClick={toggleFullScreen}
          className="rounded p-1 hover:bg-accent"
        >
          {isFullScreen ? <Minimize2 className="size-4" aria-hidden="true" /> : <Maximize2 className="size-4" aria-hidden="true" />}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {isExplorerOpen && (
          <nav
            aria-label="Solution files"
            className="max-h-40 shrink-0 overflow-auto border-b bg-sidebar pb-3 md:max-h-none md:w-64 md:border-r md:border-b-0"
          >
            <div className="px-3 py-2 text-[11px] tracking-wide uppercase opacity-80">Explorer</div>
            <Folder folder={tree} activePath={activePath} onOpen={openFile} />
          </nav>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex h-9 shrink-0 items-stretch border-b bg-sidebar">
            <ul aria-label="Open files" className="flex min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
              {openPaths.map((path) => (
                <li
                  key={path}
                  className={cn(
                    "flex shrink-0 items-center border-t-2 border-r",
                    path === activePath ? "border-t-primary bg-background" : "border-t-transparent opacity-70 hover:opacity-100",
                  )}
                >
                  <button
                    type="button"
                    aria-current={path === activePath ? "true" : undefined}
                    title={path}
                    onClick={() => setActivePath(path)}
                    className="flex h-full items-center gap-1.5 pl-3"
                  >
                    <FileIcon path={path} />
                    {fileName(path)}
                  </button>
                  <button
                    type="button"
                    aria-label={`Close ${fileName(path)}`}
                    onClick={() => closeFile(path)}
                    className="mx-1 rounded p-0.5 hover:bg-accent"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            {preview && (
              <button
                type="button"
                onClick={() => setIsPreview((isOn) => !isOn)}
                className="flex shrink-0 items-center gap-1.5 px-3 hover:bg-accent"
              >
                {isPreview ? <Code className="size-3.5" aria-hidden="true" /> : <BookOpen className="size-3.5" aria-hidden="true" />}
                {isPreview ? "Source" : "Preview"}
              </button>
            )}
          </div>

          {activePath && (
            <div className="flex h-6 shrink-0 items-center gap-1 overflow-hidden px-3 text-xs whitespace-nowrap opacity-80">
              {activePath.split("/").map((part, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="size-3" aria-hidden="true" />}
                  {part}
                </span>
              ))}
            </div>
          )}

          <div className="relative min-h-0 flex-1">
            {!activePath && <p className="p-8 text-center opacity-80">Pick a file from the explorer.</p>}
            {isShowingPreview && (
              <div className="absolute inset-0 overflow-y-auto px-6 py-4 text-sm">
                <div className="max-w-3xl">{preview}</div>
              </div>
            )}
            {activePath && !isShowingPreview && (
              <MonacoView
                files={files}
                path={activePath}
                onOpenFile={openFile}
                onCursorMove={setCursor}
              />
            )}
          </div>
          {isTerminalOpen && <Terminal result={runResult} isRunning={isRunning} onClose={() => setIsTerminalOpen(false)} />}
        </div>
      </div>

      <div className="flex h-6 shrink-0 items-center gap-4 border-t bg-sidebar px-3 text-xs text-muted-foreground">
        <span>{files.length} files</span>
        {activePath && !isShowingPreview && (
          <span className="ml-auto tabular-nums">
            Ln {cursor.line}, Col {cursor.column}
          </span>
        )}
        {activePath && <span className={isShowingPreview ? "ml-auto" : undefined}>{languageLabel(activePath)}</span>}
      </div>
    </div>
  );
}
