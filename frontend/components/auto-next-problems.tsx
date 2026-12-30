"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { pullNextDayProblems } from "@/app/actions";
import { Button } from "@/components/ui/button";

/**
 * Rendered on the Today page once every required DSA problem of the current set is solved:
 * adds the next plan day's problems by itself, however they were solved (dashboard or terminal).
 * The page then re-renders with the new set and this unmounts. It stays only when nothing could
 * be added (nothing left in the plan, or the API failed), with the reason and a retry.
 */
export function AutoNextProblems({ lessonId }: { lessonId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const pull = useCallback(
    () =>
      start(async () => {
        try {
          setError((await pullNextDayProblems(lessonId)).error ?? null);
        } catch {
          setError("Couldn't add the next day's problems");
        }
      }),
    [lessonId],
  );

  useEffect(() => {
    if (started.current) return; // Strict Mode runs effects twice in dev
    started.current = true;
    pull();
  }, [pull]);

  if (error && !pending) {
    return (
      <div role="alert" className="flex flex-col items-end gap-1">
        <span className="max-w-56 text-right text-xs text-muted-foreground">{error}</span>
        <Button size="sm" variant="outline" onClick={pull}>
          Try again
        </Button>
      </div>
    );
  }
  return (
    <span role="status" className="text-xs text-muted-foreground">
      Adding next day&apos;s problems…
    </span>
  );
}
