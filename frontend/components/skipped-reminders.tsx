"use client";

import { useEffect, useState } from "react";
import { BookmarkCheck } from "lucide-react";
import { fetchSkippedToday, markReminderRead, type ReminderCard } from "@/app/reminders-actions";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/** Fired by the popup stack after a SKIP or OK, so the count here stays right. */
export const REMINDERS_CHANGED = "prep:reminders-changed";

/** Header button: the cards skipped today, to read when there's time. Always shown (count 0 = none). */
export function SkippedReminders() {
  const [cards, setCards] = useState<ReminderCard[]>([]);
  const [more, setMore] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      void fetchSkippedToday().then((next) => {
        if (active) setCards(next);
      });
    };
    load();
    window.addEventListener(REMINDERS_CHANGED, load);
    return () => {
      active = false;
      window.removeEventListener(REMINDERS_CHANGED, load);
    };
  }, []);

  const ok = async (key: string) => {
    setCards((cs) => cs.filter((c) => c.key !== key)); // optimistic
    await markReminderRead(key);
    window.dispatchEvent(new Event(REMINDERS_CHANGED));
  };

  if (cards.length === 0) return null;

  return (
    <Sheet>
      <SheetTrigger render={<Button variant="ghost" size="sm" aria-label={`${cards.length} skipped reminders`} />}>
        <BookmarkCheck data-icon="inline-start" aria-hidden="true" /> Skipped
        <span className="ml-1 rounded-full bg-primary px-1.5 text-xs tabular-nums text-primary-foreground">
          {cards.length}
        </span>
      </SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b pr-12">
          <SheetTitle>Skipped today</SheetTitle>
          <SheetDescription>Press OK once you have read one. It leaves this list and the stack until the next round.</SheetDescription>
        </SheetHeader>
        <ul className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {cards.length === 0 && <li className="text-sm text-muted-foreground">Nothing skipped today.</li>}
          {cards.map((c) => (
            <li key={c.key} className="rounded-xl border bg-card p-3 text-sm">
              <p className="font-semibold leading-snug">{c.title}</p>
              {more === c.key ? (
                <div className="mt-1 text-[0.8125rem]">
                  <Markdown>{c.bodyMd}</Markdown>
                </div>
              ) : (
                <p className="mt-1 text-[0.8125rem] leading-snug text-muted-foreground">{c.quick}</p>
              )}
              <div className="mt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setMore(more === c.key ? null : c.key)}
                  className="text-xs text-primary underline-offset-2 hover:underline"
                >
                  {more === c.key ? "Less" : "More"}
                </button>
                <Button size="sm" onClick={() => void ok(c.key)}>
                  OK
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
