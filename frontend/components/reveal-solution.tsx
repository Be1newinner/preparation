"use client";

import { useState, useTransition } from "react";
import { markSolutionShown } from "@/app/dsa/actions";
import { Button } from "@/components/ui/button";

/**
 * Stands in for a DSA solution the student hasn't cleared or asked for yet. Opening it counts as
 * asking and is recorded; the page then re-renders with the solution.
 */
export function RevealSolution({ lcNumber }: { lcNumber: number }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const reveal = () =>
    startTransition(async () => {
      setError(null);
      const result = await markSolutionShown(lcNumber);
      if (!result.ok) setError(result.error);
    });

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">
        You haven&apos;t cleared this problem yet. Try a hint from Ask Claude first? Opening the solution records that you
        asked for it, and it stays visible here afterwards.
      </p>
      <Button onClick={reveal} disabled={pending}>
        {pending ? "Opening…" : "Show the solution"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
