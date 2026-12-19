"use client";

import { useState, useTransition } from "react";
import { BookOpenCheck } from "lucide-react";
import { markSolutionShown } from "@/app/dsa/actions";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

/**
 * The header's "Solution" button on a DSA problem page. Opens the approved SDE-2 solution in a side
 * panel. Before the problem is cleared (and if it was never asked for), the panel first asks for
 * confirmation, because opening it counts as asking for the solution and is recorded.
 */
export function SolutionButton({
  lcNumber,
  revealed,
  note,
  children,
}: {
  lcNumber: number;
  /** Cleared, or already asked for: show the solution straight away. */
  revealed: boolean;
  /** One line under the title, e.g. "Signed off on 2026-12-18". */
  note: string;
  /** The rendered solution (a Server Component's markdown). */
  children: React.ReactNode;
}) {
  const [unlocked, setUnlocked] = useState(revealed);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const reveal = () =>
    startTransition(async () => {
      setError(null);
      const result = await markSolutionShown(lcNumber);
      if (result.ok) setUnlocked(true);
      else setError(result.error);
    });

  return (
    <Sheet>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>
        <BookOpenCheck data-icon="inline-start" aria-hidden="true" /> Solution
      </SheetTrigger>
      <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b pr-12">
          <SheetTitle>Approved solution · LC {lcNumber}</SheetTitle>
          <SheetDescription>{note}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          {unlocked ? (
            children
          ) : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-sm text-muted-foreground">
                You haven&apos;t cleared this problem yet. Try a hint from Ask Claude first? Opening the solution
                records that you asked for it, and it stays visible here afterwards.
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
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
