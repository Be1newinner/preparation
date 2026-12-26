"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { markSolved } from "@/app/dsa/actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * The header's "Mark solved" button on a DSA problem page (shown while the problem is Pending).
 * Asks whether it was solved cold, because Got-It-Cold drives the re-solve schedule.
 */
export function MarkSolvedButton({
  lcNumber,
  helped,
}: {
  lcNumber: number;
  /** Solution was opened. */ helped: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const solve = (cold: boolean) =>
    startTransition(async () => {
      setError(null);
      const result = await markSolved(lcNumber, cold);
      if (result.ok) router.refresh();
      else setError(result.error);
    });

  return (
    <div className="flex items-center gap-2">
      {error && (
        <span role="alert" className="text-sm text-destructive">
          {error}
        </span>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button size="sm" disabled={pending} />}>
          <CircleCheck data-icon="inline-start" aria-hidden="true" />{" "}
          {pending ? "Saving…" : "Mark solved"}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!helped && (
            <DropdownMenuItem onClick={() => solve(true)}>
              Solved cold (no help, first trial)
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={() => solve(false)}>
            Solved with help (hint, solution or retries)
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
