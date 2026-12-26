"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RefreshCw, X } from "lucide-react";
import { tagsForPage, type CacheTag } from "@/lib/cache-tags";
import { cn } from "@/lib/utils";

type Versions = Partial<Record<CacheTag, number>>;

async function remoteVersions(): Promise<Versions | null> {
  try {
    const res = await fetch("/api/v1/cache/versions", { cache: "no-store" });
    const body = (await res.json()) as { success?: boolean; data?: { versions?: Versions } };
    return body.success ? (body.data?.versions ?? null) : null;
  } catch {
    return null; // offline: keep showing what we have
  }
}

/**
 * "Page updated · Show": the page was served instantly from the cache; once it's on screen this
 * asks the server for the current versions (after load, and whenever the window regains focus).
 * If anything this page reads changed since it rendered (the nightly lesson, a CLI script,
 * another tab), it offers the newer page instead of swapping it in while you read.
 */
export function FreshnessPill({ rendered }: { rendered: Versions }) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  // Which render (versions + page) was found stale, or dismissed; a new render clears both
  const renderKey = `${pathname}|${JSON.stringify(rendered)}`;
  const [staleKey, setStaleKey] = useState<string | null>(null);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  useEffect(() => {
    const tags = tagsForPage(pathname);
    let cancelled = false;
    const check = async () => {
      if (document.hidden) return;
      const remote = await remoteVersions();
      if (cancelled || !remote) return;
      if (tags.some((t) => (remote[t] ?? 1) > (rendered[t] ?? 1))) setStaleKey(renderKey);
    };
    void check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [pathname, rendered, renderKey]);

  if (staleKey !== renderKey || dismissedKey === renderKey) return null;

  return (
    <div
      role="status"
      className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border bg-popover py-1 pr-1 pl-4 text-sm text-popover-foreground shadow-paper animate-in fade-in slide-in-from-bottom-2"
    >
      <span className="mr-1 inline-block size-2 rounded-full bg-highlight ring-2 ring-highlight/30" aria-hidden="true" />
      <span>This page has newer data.</span>
      <button
        type="button"
        onClick={() => startRefresh(() => router.refresh())}
        disabled={refreshing}
        className="ml-1 inline-flex h-7 items-center gap-1.5 rounded-full bg-primary px-3 font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-70"
      >
        <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} aria-hidden="true" />
        {refreshing ? "Updating…" : "Show"}
      </button>
      <button
        type="button"
        onClick={() => setDismissedKey(renderKey)}
        aria-label="Dismiss"
        className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
