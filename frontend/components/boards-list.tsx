"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { useHydrated } from "@/hooks/use-hydrated";
import { Brain, PencilRuler, Plus, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, StatusBadge } from "@/components/dashboard";
import { boardsApi, type BoardMode, type BoardSummary, type BoardTrack } from "@/lib/boards-client";

const modeInfo: Record<BoardMode, { label: string; icon: typeof Brain; tone: "success" | "neutral" | "warning" }> = {
  recall: { label: "From memory", icon: Brain, tone: "warning" },
  copy: { label: "Copy", icon: PencilRuler, tone: "success" },
  free: { label: "Blank", icon: Square, tone: "neutral" },
};

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Whiteboards for one track: blank ones, copies of a page's diagram, and from-memory drills. */
export function BoardsList({ track }: { track: BoardTrack }) {
  const router = useRouter();
  const { data: cachedBoards, error: swrError, mutate } = useSWR<BoardSummary[]>(`/api/v1/boards?track=${track}`);
  // The server has no cached list: show the loading state while hydrating, then the cache (lib/swr.ts)
  const boards = useHydrated() ? cachedBoards : undefined;
  const [actionError, setActionError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const error = actionError ?? (swrError ? (swrError instanceof Error ? swrError.message : String(swrError)) : null);

  async function createBlank() {
    setCreating(true);
    setActionError(null);
    try {
      const board = await boardsApi.create({ title: "Untitled board", track, mode: "free" });
      await mutate((list) => (list ? [board, ...list] : [board]), { revalidate: false });
      router.push(`/${track}/boards/${board.id}`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
      setCreating(false);
    }
  }

  async function remove(id: string) {
    await mutate((list) => list?.filter((b) => b.id !== id), { revalidate: false });
    await boardsApi.remove(id);
  }

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title={track === "hld" ? "HLD boards" : "Frontend SD boards"}
          description={
            <>
              Excalidraw whiteboards. Open any diagram in a guide or story with <b>Edit on a board</b>, or practise with{" "}
              <b>Draw from memory</b>: the diagram stays hidden until you&apos;ve drawn yours.
            </>
          }
        />
        <Button onClick={createBlank} disabled={creating}>
          <Plus /> {creating ? "Creating…" : "New blank board"}
        </Button>
      </div>

      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
      {!boards && !error && <div className="h-32 animate-pulse rounded-xl bg-muted" />}
      {boards?.length === 0 && (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No boards yet. Start a blank one, or open a diagram from{" "}
          <Link className="underline" href={`/${track}/guides`}>
            the guides
          </Link>
          .
        </p>
      )}
      {boards && boards.length > 0 && (
        <ul className="divide-y rounded-xl border">
          {boards.map((b) => {
            const { label, icon: Icon, tone } = modeInfo[b.mode];
            return (
              <li key={b.id} className="flex items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-muted/50">
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <Link href={`/${track}/boards/${b.id}`} className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{b.title}</span>
                  <span className="text-xs text-muted-foreground">Edited {fmt.format(new Date(b.updatedAt))}</span>
                </Link>
                <StatusBadge tone={tone}>{label}</StatusBadge>
                <Button variant="ghost" size="icon-sm" onClick={() => remove(b.id)} aria-label={`Delete ${b.title}`}>
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
