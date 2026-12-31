"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Timer } from "lucide-react";
import { saveTimeTaken, type TimedItem } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMinutes } from "@/lib/problem-time";
import { cn } from "@/lib/utils";

/**
 * "Expected 20 min · Last solve 17 min", at the top of a problem page. Once it's solved, the
 * student can enter or correct the time (Claude also records it when it logs a solve).
 */
export function ProblemTime({
  item,
  expected,
  taken,
  solved,
}: {
  item: TimedItem;
  expected: number;
  taken: number | null;
  solved: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const save = (form: FormData) => {
    const minutes = Number(form.get("minutes"));
    startTransition(async () => {
      const result = await saveTimeTaken(item, minutes);
      setError(result.error ?? null);
      if (result.error) return;
      setEditing(false);
      router.refresh();
    });
  };

  return (
    <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular-nums">
      <Timer className="size-4 text-muted-foreground" aria-hidden="true" />
      <span>
        Expected <strong className="font-medium">{formatMinutes(expected)}</strong>
      </span>
      {taken !== null && !editing && (
        <span>
          <span className="text-muted-foreground">·</span> Last solve{" "}
          <strong className={cn("font-medium", taken <= expected ? "text-success" : "text-warning")}>{formatMinutes(taken)}</strong>
        </span>
      )}
      {solved && !editing && (
        <Button variant="ghost" size="xs" onClick={() => setEditing(true)}>
          {taken === null ? "Add time taken" : "Edit"}
        </Button>
      )}
      {editing && (
        <form action={save} className="flex items-center gap-1.5">
          <label htmlFor="time-taken">Time taken</label>
          <Input id="time-taken" name="minutes" type="number" min={1} max={1440} step={1} required autoFocus defaultValue={taken ?? undefined} className="h-7 w-20" />
          min
          <Button type="submit" size="xs" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
          <Button type="button" variant="ghost" size="xs" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </form>
      )}
      {error && (
        <span role="alert" className="text-destructive">
          {error}
        </span>
      )}
    </div>
  );
}
