"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageSquarePlus, Sparkles, Trash2, X } from "lucide-react";
import type { PageAnnotation } from "@/lib/api";
import {
  ANNOTATIONS_CHANGED_EVENT,
  dispatchAnnotationsChanged,
  dispatchAskSelection,
  dispatchOpenAnnotationChat,
  type AnnotationsChangedDetail,
} from "@/lib/annotation-events";
import { applyHighlights, captureSelectionAnchor, clearHighlights, type TextAnchor } from "@/lib/text-anchor";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent } from "@/components/ui/popover";

interface SelectionPill {
  scopeKey: string;
  anchor: TextAnchor;
  top: number;
  left: number;
}

/**
 * Wraps `#main-content` children to:
 * 1. Show a floating "Ask Claude" pill when text is selected.
 * 2. Highlight text that already has saved Claude Q&As with a clickable `(N)` badge.
 * 3. Open a Q&A popup on click with history and a "Ask follow-up in chat" action.
 */
export function PageAnnotations({
  children,
  canAskClaude = true,
}: {
  children: React.ReactNode;
  canAskClaude?: boolean;
}) {
  const pathname = usePathname() ?? "/";
  const containerRef = useRef<HTMLDivElement>(null);
  const [scopeOverride, setScopeOverride] = useState<{ pathname: string; key: string } | null>(null);
  const [annotations, setAnnotations] = useState<PageAnnotation[]>([]);
  const [selectionPill, setSelectionPill] = useState<SelectionPill | null>(null);
  const [openState, setOpenState] = useState<{ id: string; scopeKey: string; rect: DOMRect } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isMutatingRef = useRef(false);
  const annotationsRef = useRef<PageAnnotation[]>([]);

  const scopeKey = scopeOverride?.pathname === pathname ? scopeOverride.key : pathname;

  const resolveScopeKey = useCallback(() => {
    const scoped = containerRef.current?.querySelector<HTMLElement>("[data-annotation-scope]");
    return scoped?.dataset.annotationScope || pathname;
  }, [pathname]);

  useEffect(() => {
    annotationsRef.current = annotations;
  }, [annotations]);

  // Fetch saved annotations for the active canonical scopeKey
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/v1/annotations?scopeKey=${encodeURIComponent(scopeKey)}`, { cache: "no-store" });
        const body = await res.json().catch(() => null);
        if (active && res.ok && body?.success) {
          setAnnotations(body.data as PageAnnotation[]);
        } else if (active) {
          setAnnotations([]);
        }
      } catch {
        if (active) setAnnotations([]);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [scopeKey]);

  // Sync live updates emitted when Ask Claude saves an answer or removes an annotation
  useEffect(() => {
    const onChange = (ev: Event) => {
      const detail = (ev as CustomEvent<AnnotationsChangedDetail>).detail;
      if (detail?.deletedId) {
        setAnnotations((prev) => prev.filter((a) => a.id !== detail.deletedId));
        setOpenState((curr) => (curr?.id === detail.deletedId ? null : curr));
        return;
      }
      const next = detail?.annotation;
      if (!next || next.scopeKey !== scopeKey) return;
      setAnnotations((prev) => {
        const idx = prev.findIndex((a) => a.id === next.id);
        if (idx < 0) return [...prev, next];
        const copy = [...prev];
        copy[idx] = next;
        return copy;
      });
    };
    window.addEventListener(ANNOTATIONS_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(ANNOTATIONS_CHANGED_EVENT, onChange);
  }, [scopeKey]);

  const paintHighlights = useCallback((items: PageAnnotation[]) => {
    const root = containerRef.current;
    if (!root) return;
    isMutatingRef.current = true;
    try {
      applyHighlights(
        root,
        items.map((a) => ({
          id: a.id,
          quote: a.quote,
          prefix: a.prefix,
          suffix: a.suffix,
          count: a.entries.length,
        }))
      );
    } finally {
      queueMicrotask(() => {
        isMutatingRef.current = false;
      });
    }
  }, []);

  // Re-apply highlights whenever annotations update
  useEffect(() => {
    paintHighlights(annotations);
    const root = containerRef.current;
    return () => {
      if (root) clearHighlights(root);
    };
  }, [annotations, paintHighlights]);

  // Watch for Suspense / async content streaming so highlights apply once content arrives
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const syncDom = () => {
      const resolved = resolveScopeKey();
      if (resolved !== scopeKey) {
        setScopeOverride(resolved === pathname ? null : { pathname, key: resolved });
      }
      paintHighlights(annotationsRef.current);
    };
    const observer = new MutationObserver(() => {
      if (isMutatingRef.current) return;
      clearTimeout(timer);
      timer = setTimeout(syncDom, 60);
    });
    observer.observe(root, { childList: true, subtree: true });
    // Also check once asynchronously in case DocumentView mounted synchronously
    timer = setTimeout(syncDom, 0);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [paintHighlights, pathname, resolveScopeKey, scopeKey]);

  // Selection listener for floating "Ask Claude" pill
  useEffect(() => {
    if (!canAskClaude) return;
    const updateSelection = () => {
      setTimeout(() => {
        const root = containerRef.current;
        const sel = window.getSelection();
        if (!root || !sel) {
          setSelectionPill(null);
          return;
        }
        const captured = captureSelectionAnchor(root, sel);
        if (!captured) {
          setSelectionPill(null);
          return;
        }
        const { rect, ...anchor } = captured;
        const pillWidth = 128;
        const left = Math.min(Math.max(12, rect.left + rect.width / 2 - pillWidth / 2), window.innerWidth - pillWidth - 12);
        const top = rect.top > 56 ? rect.top - 42 : rect.bottom + 8;
        setSelectionPill({ scopeKey: resolveScopeKey(), anchor, top, left });
      }, 10);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectionPill(null);
    };
    const onScroll = () => setSelectionPill(null);

    document.addEventListener("mouseup", updateSelection);
    document.addEventListener("keyup", updateSelection);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mouseup", updateSelection);
      document.removeEventListener("keyup", updateSelection);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [canAskClaude, resolveScopeKey]);

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const hit = target.closest<HTMLElement>("[data-annotation-id], [data-annotation-badge]");
    if (!hit) return;
    const id = hit.dataset.annotationId ?? hit.dataset.annotationBadge;
    if (!id) return;
    e.preventDefault();
    setSelectionPill(null);
    setOpenState({ id, scopeKey, rect: DOMRect.fromRect(hit.getBoundingClientRect()) });
  };

  const visiblePill = selectionPill?.scopeKey === scopeKey ? selectionPill : null;
  const openAnnotation = useMemo(
    () => (openState?.scopeKey === scopeKey ? annotations.find((a) => a.id === openState.id) ?? null : null),
    [annotations, openState, scopeKey]
  );

  const popupAnchor = useMemo(
    () => (openState ? { getBoundingClientRect: () => openState.rect } : undefined),
    [openState]
  );

  const askSelected = () => {
    if (!visiblePill) return;
    const anchor = { ...visiblePill.anchor, scopeKey: resolveScopeKey() };
    setSelectionPill(null);
    window.getSelection()?.removeAllRanges();
    dispatchAskSelection({ anchor });
  };

  const removeAnnotation = async (id: string) => {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/annotations/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        setOpenState(null);
        dispatchAnnotationsChanged({ deletedId: id });
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div ref={containerRef} onClick={handleContainerClick}>
      {children}

      {visiblePill && (
        <div
          data-annotation-ui="true"
          className="fixed z-50 animate-in fade-in-0 zoom-in-95 duration-100"
          style={{ top: visiblePill.top, left: visiblePill.left }}
        >
          <Button
            type="button"
            size="sm"
            onMouseDown={(e) => e.preventDefault()}
            onClick={askSelected}
            className="shadow-md"
          >
            <Sparkles data-icon="inline-start" aria-hidden="true" />
            Ask Claude
          </Button>
        </div>
      )}

      <Popover open={Boolean(openAnnotation)} onOpenChange={(next) => !next && setOpenState(null)}>
        {openAnnotation && popupAnchor && (
          <PopoverContent anchor={popupAnchor} data-annotation-ui="true" className="w-[26rem] p-0">
            <div className="flex items-start justify-between gap-2 border-b px-4 py-3">
              <div className="min-w-0">
                <p className="line-clamp-2 text-xs font-medium text-muted-foreground">
                  &ldquo;{openAnnotation.quote}&rdquo;
                </p>
                <p className="mt-0.5 text-xs font-semibold">
                  {openAnnotation.entries.length}{" "}
                  {openAnnotation.entries.length === 1 ? "saved answer" : "saved answers"}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Close popup"
                onClick={() => setOpenState(null)}
              >
                <X />
              </Button>
            </div>

            <div className="flex max-h-80 flex-col gap-3 overflow-y-auto px-4 py-3 text-sm">
              {openAnnotation.entries.map((entry, idx) => (
                <div key={entry.id} className={idx > 0 ? "border-t pt-3" : undefined}>
                  <p className="rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium whitespace-pre-wrap">
                    {entry.question}
                  </p>
                  <div className="mt-2 text-[0.8125rem]">
                    <Markdown>{entry.answer}</Markdown>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={deleting}
                onClick={() => void removeAnnotation(openAnnotation.id)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 data-icon="inline-start" aria-hidden="true" />
                Remove
              </Button>
              {canAskClaude && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const ann = openAnnotation;
                    setOpenState(null);
                    dispatchOpenAnnotationChat({
                      annotationId: ann.id,
                      sessionId: ann.sessionId,
                      scopeKey: ann.scopeKey,
                      quote: ann.quote,
                    });
                  }}
                >
                  <MessageSquarePlus data-icon="inline-start" aria-hidden="true" />
                  Ask follow-up in chat
                </Button>
              )}
            </div>
          </PopoverContent>
        )}
      </Popover>
    </div>
  );
}
