"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GripHorizontal } from "lucide-react";
import {
  fetchReminderStack,
  markReminderRead,
  skipReminder,
  type ReminderCard,
  type ReminderProgress,
} from "@/app/reminders-actions";
import { Markdown } from "@/components/markdown";
import { REMINDERS_CHANGED } from "@/components/skipped-reminders";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Draggable reminder stack on every page: three learnings piled like cards, the top one active.
 * The stack is pinned on the backend: every popup brings back the same 3 cards until each is
 * OK'd. OK = I read it (a new card takes its slot next time; it won't come back until every
 * learning has been read); SKIP = not yet (hidden for this popup, back in the next one).
 * Drag the grip to move the whole stack. It appears at random times, never two
 * stacks at once, and not more often than MIN_GAP_MS even across reloads.
 */

const POS_KEY = "prep.reminders.pos";
const LAST_KEY = "prep.reminders.lastShownAt";
const MIN_GAP_MS = 2 * 60_000;
const FIRST_DELAY: [number, number] = [20_000, 60_000];
const NEXT_DELAY: [number, number] = [3 * 60_000, 8 * 60_000];

const KIND_LABEL = { dsa: "DSA", lld: "LLD", hld: "HLD", fsd: "Frontend SD", note: "Note" } as const;
const between = ([a, b]: [number, number]) => a + Math.random() * (b - a);

function store<T>(key: string, value?: T): T | null {
  try {
    if (value === undefined) return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private window: it still works, just without remembering
  }
  return null;
}

export function ReminderStack() {
  const [cards, setCards] = useState<ReminderCard[]>([]);
  const [progress, setProgress] = useState<ReminderProgress | null>(null);
  const [expanded, setExpanded] = useState(false); // "More": the full text instead of the quick read
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null); // top-left, px
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const open = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);

  const scheduleRef = useRef<(range: [number, number]) => void>(() => {});

  const schedule = useCallback((range: [number, number]) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const last = store<number>(LAST_KEY) ?? 0;
      if (open.current || document.hidden || Date.now() - last < MIN_GAP_MS) {
        return scheduleRef.current(NEXT_DELAY);
      }
      const stack = await fetchReminderStack();
      if (!stack || stack.cards.length === 0) return scheduleRef.current(NEXT_DELAY);
      store(LAST_KEY, Date.now());
      open.current = true;
      setPos((p) => p ?? store<{ x: number; y: number }>(POS_KEY));
      setCards(stack.cards);
      setProgress(stack.progress);
    }, between(range));
  }, []);

  useEffect(() => {
    scheduleRef.current = schedule;
    schedule(FIRST_DELAY);
    return () => clearTimeout(timer.current);
  }, [schedule]);

  const finish = (rest: ReminderCard[]) => {
    setExpanded(false);
    setCards(rest);
    if (rest.length === 0) {
      open.current = false;
      schedule(NEXT_DELAY);
    }
  };
  const ok = async () => {
    const top = cards[0];
    if (!top) return;
    finish(cards.slice(1));
    const p = await markReminderRead(top.key);
    if (p) setProgress(p);
    window.dispatchEvent(new Event(REMINDERS_CHANGED));
  };
  const skip = async () => {
    const top = cards[0];
    if (!top) return;
    finish(cards.slice(1));
    await skipReminder(top.key);
    window.dispatchEvent(new Event(REMINDERS_CHANGED));
  };

  // ─── drag (pointer events on the grip; position kept inside the viewport) ───
  const onDown = (e: React.PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const r = box.current?.getBoundingClientRect();
    if (!d || !r) return;
    setPos({
      x: Math.min(Math.max(0, e.clientX - d.dx), window.innerWidth - r.width),
      y: Math.min(Math.max(0, e.clientY - d.dy), window.innerHeight - 60),
    });
  };
  const onUp = () => {
    drag.current = null;
    if (pos) store(POS_KEY, pos);
  };

  if (cards.length === 0) return null;
  const placed = pos ? { left: pos.x, top: pos.y } : { right: 24, bottom: 24 };

  return (
    <div
      ref={box}
      role="complementary"
      aria-label="Learning reminder"
      className="fixed z-50 w-[22rem] max-w-[calc(100vw-1rem)]"
      style={{ ...placed, paddingBottom: 20 }}
    >
      <div className="relative">
        {/* the cards behind: shown smaller and lower, like a pile */}
        {cards
          .slice(0, 3)
          .map((c, i) => ({ c, i }))
          .reverse()
          .map(({ c, i }) => (
            <div
              key={c.key}
              aria-hidden={i > 0}
              className={cn(
                "w-full origin-bottom rounded-xl border bg-card text-card-foreground shadow-lg transition-[transform,opacity] duration-200",
                i === 0 ? "relative" : "pointer-events-none absolute inset-x-0 top-0 h-full"
              )}
              style={
                i === 0
                  ? undefined
                  : { transform: `translateY(${i * 10}px) scale(${1 - i * 0.05})`, opacity: 1 - i * 0.25, zIndex: -i }
              }
            >
              {i === 0 && (
                <>
                  <div
                    onPointerDown={onDown}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    className="flex cursor-grab touch-none items-center justify-between gap-2 border-b px-3 py-1.5 text-xs text-muted-foreground active:cursor-grabbing"
                  >
                    <span className="font-medium">
                      {KIND_LABEL[c.kind]} · {cards.length} in this stack
                    </span>
                    <GripHorizontal className="size-4" aria-hidden />
                  </div>
                  <div className="max-h-[50vh] overflow-y-auto px-3 py-2 text-sm">
                    <p className="font-semibold leading-snug">{c.title}</p>
                    {expanded ? (
                      <div className="mt-1 text-[0.8125rem]">
                        <Markdown>{c.bodyMd}</Markdown>
                      </div>
                    ) : (
                      <p className="mt-1 text-[0.8125rem] leading-snug text-muted-foreground">{c.quick}</p>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpanded((v) => !v)}
                      className="mt-1 text-xs text-primary underline-offset-2 hover:underline"
                    >
                      {expanded ? "Less" : "More"}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t px-3 py-2">
                    <span className="text-xs text-muted-foreground">
                      {progress ? `read ${progress.read}/${progress.total} · round ${progress.cycle}` : ""}
                    </span>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={skip}>
                        Skip
                      </Button>
                      <Button size="sm" onClick={ok}>
                        OK
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}
