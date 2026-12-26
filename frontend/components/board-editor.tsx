"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import useSWR, { useSWRConfig } from "swr";
import { ArrowLeft, Eye, EyeOff, ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MermaidSvg } from "@/components/mermaid-diagram";
import { boardsApi, type Board, type BoardScene, type BoardTrack } from "@/lib/boards-client";
import type { CanvasChange } from "@/components/board-canvas";

const BoardCanvas = dynamic(() => import("@/components/board-canvas"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" aria-label="Loading board" />,
});

type SaveState = "saved" | "dirty" | "saving" | "error";
const SAVE_DELAY_MS = 1200;

/**
 * One whiteboard. Edits save on their own a moment after you stop drawing. A recall board keeps
 * its diagram hidden: draw first, then "Show answer" to compare (or load it beside your drawing).
 */
export function BoardEditor({ id, track }: { id: string; track: BoardTrack }) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const { mutate: globalMutate } = useSWRConfig();
  const swrKey = `/api/v1/boards/${encodeURIComponent(id)}`;
  const { data: board, error: swrLoadError, mutate } = useSWR<Board>(swrKey);
  const loadError = swrLoadError ? (swrLoadError instanceof Error ? swrLoadError.message : String(swrLoadError)) : null;
  const [title, setTitle] = useState("");
  const savedTitle = useRef("");
  const initializedId = useRef<string | null>(null);
  const [save, setSave] = useState<SaveState>("saved");
  const [showAnswer, setShowAnswer] = useState(false);
  const pending = useRef<BoardScene | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canvas = useRef<{ addScene: (scene: BoardScene) => void } | null>(null);

  useEffect(() => {
    if (!board || initializedId.current === board.id) return;
    initializedId.current = board.id;
    setTitle(board.title);
    savedTitle.current = board.title;
    // A copy board is the diagram itself, so it starts with the reference open
    setShowAnswer(board.mode === "copy");
  }, [board]);

  // The save in flight, if any. Saves never overlap: a slow PATCH (e.g. a stalled connection)
  // finishing after a newer one would otherwise overwrite the newer scene with the older one.
  const saving = useRef<Promise<void> | null>(null);

  /** Saves whatever scene is newest at the moment it runs (nothing if it's already saved). */
  const saveLatest = useCallback(async () => {
    const scene = pending.current;
    if (!scene) return;
    pending.current = null;
    setSave("saving");
    try {
      await boardsApi.update(id, { scene });
      // Update cached board scene & board list without re-mounting Excalidraw
      void mutate((curr) => (curr ? { ...curr, scene, updatedAt: new Date().toISOString() } : curr), { revalidate: false });
      void globalMutate(`/api/v1/boards?track=${track}`);
      setSave(pending.current ? "dirty" : "saved");
    } catch {
      pending.current ??= scene; // keep it for the next try
      setSave("error");
    }
  }, [globalMutate, id, mutate, track]);

  /** Queues a save after the one in flight, so saves reach the server in the order they were made. */
  const flush = useCallback((): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const next: Promise<void> = (saving.current ?? Promise.resolve()).then(saveLatest).finally(() => {
      if (saving.current === next) saving.current = null;
    });
    saving.current = next;
    return next;
  }, [saveLatest]);

  const onChange = useCallback(
    ({ scene }: CanvasChange) => {
      pending.current = scene;
      setSave("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY_MS);
    },
    [flush]
  );

  // Save on the way out (route change) and warn before closing the tab with unsaved shapes
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      void flush();
    };
  }, [flush]);

  async function rename() {
    // board stays as loaded: the canvas reads it once, on mount
    const next = title.trim();
    if (!next || next === savedTitle.current) return setTitle(savedTitle.current);
    await boardsApi.update(id, { title: next });
    savedTitle.current = next;
    setTitle(next);
    void mutate((curr) => (curr ? { ...curr, title: next, updatedAt: new Date().toISOString() } : curr), { revalidate: false });
    void globalMutate(`/api/v1/boards?track=${track}`);
  }

  async function remove() {
    if (!board) return;
    pending.current = null;
    await mutate(undefined, { revalidate: false });
    await boardsApi.remove(id);
    router.push(`/${track}/boards`);
  }

  async function loadAnswer() {
    if (!board?.reference || !canvas.current) return;
    const { mermaidToScene } = await import("@/components/board-canvas");
    canvas.current.addScene(await mermaidToScene(board.reference));
  }

  if (loadError) return <p className="text-sm text-destructive">Couldn&apos;t open the board: {loadError}</p>;

  const saveLabel = { saved: "Saved", dirty: "Unsaved…", saving: "Saving…", error: "Not saved, retrying on next edit" }[save];

  return (
    <div className="flex h-[calc(100svh-9rem)] min-h-[480px] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/${track}/boards`} />}>
          <ArrowLeft /> Boards
        </Button>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={rename}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          aria-label="Board title"
          className="h-8 max-w-md flex-1 font-medium"
          disabled={!board}
        />
        <span className={`text-xs ${save === "error" ? "text-destructive" : "text-muted-foreground"}`} aria-live="polite">
          {saveLabel}
        </span>
        <div className="ml-auto flex items-center gap-1">
          {board?.sourceKey && (
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={board.sourceKey} />}>
              Source page
            </Button>
          )}
          {board?.reference && (
            <Button variant={showAnswer ? "secondary" : "outline"} size="sm" onClick={() => setShowAnswer((s) => !s)} aria-pressed={showAnswer}>
              {showAnswer ? <EyeOff /> : <Eye />} {board.mode === "recall" ? (showAnswer ? "Hide answer" : "Show answer") : showAnswer ? "Hide reference" : "Reference"}
            </Button>
          )}
          {board?.reference && board.mode === "recall" && showAnswer && (
            <Button variant="ghost" size="sm" onClick={loadAnswer} title="Put the answer's shapes next to your drawing">
              <ImagePlus /> Load answer onto board
            </Button>
          )}
          <Button variant="ghost" size="icon-sm" onClick={remove} aria-label="Delete board" title="Delete board">
            <Trash2 />
          </Button>
        </div>
      </div>

      {board?.mode === "recall" && !showAnswer && (
        <p className="text-xs text-muted-foreground">
          Draw the design from memory first, box by box, saying why each box exists. Then show the answer and mark what you missed.
        </p>
      )}

      <div className="flex min-h-0 flex-1 gap-3">
        <div className="min-w-0 flex-1 overflow-hidden rounded-xl border">
          {board && (
            <BoardCanvas
              board={board}
              theme={resolvedTheme === "dark" ? "dark" : "light"}
              onChange={onChange}
              onReady={(api) => (canvas.current = api)}
            />
          )}
        </div>
        {board?.reference && showAnswer && (
          <aside className="w-[38%] min-w-72 overflow-auto rounded-xl border bg-card p-3" aria-label="Answer diagram">
            <MermaidSvg code={board.reference} title={`${title} (answer)`} className="[&_svg]:h-auto [&_svg]:max-w-full" />
          </aside>
        )}
      </div>
    </div>
  );
}
