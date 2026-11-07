"use client";

import { useState, useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { pullNextDayProblems } from "@/app/actions";
import { Button } from "@/components/ui/button";

/**
 * Shown on the Today page once every required DSA problem of the current set is solved:
 * swaps in the next plan day's problems. The page re-renders from the server once they're added.
 */
export function NextProblemsButton({ lessonId }: { lessonId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError((await pullNextDayProblems(lessonId)).error ?? null);
          })
        }
      >
        {pending ? "Adding…" : "Next day's problems"}
        {!pending && <ArrowRight data-icon="inline-end" />}
      </Button>
      {error && <span className="max-w-56 text-right text-xs text-destructive">{error}</span>}
    </div>
  );
}
