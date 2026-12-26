"use client";

import { useState, type ReactNode } from "react";
import { Check, Eye, Minus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Rating } from "@/components/walkthrough/progress";

const RATINGS: { value: Rating; label: string; icon: typeof Check; tone: string }[] = [
  { value: "got", label: "Got it", icon: Check, tone: "data-[on=true]:border-success data-[on=true]:bg-success/12 data-[on=true]:text-success" },
  { value: "partly", label: "Partly", icon: Minus, tone: "data-[on=true]:border-warning data-[on=true]:bg-warning/12 data-[on=true]:text-warning" },
  { value: "missed", label: "Missed it", icon: X, tone: "data-[on=true]:border-destructive data-[on=true]:bg-destructive/10 data-[on=true]:text-destructive" },
];

/**
 * Try first, then look: the guide's text stays hidden until the student has answered from memory
 * (typed, or said out loud and skipped). After the reveal they compare and rate themselves.
 */
export function RecallGate({
  prompt,
  answer,
  onAnswer,
  rating,
  onRate,
  revealLabel = "Reveal the guide",
  compact = false,
  children,
}: {
  prompt: string;
  answer: string;
  onAnswer: (text: string) => void;
  rating?: Rating;
  onRate: (rating: Rating) => void;
  revealLabel?: string;
  compact?: boolean;
  children: ReactNode;
}) {
  const [revealed, setRevealed] = useState(Boolean(rating));
  const shown = revealed || Boolean(rating);

  if (!shown) {
    return (
      <div className={cn("rounded-lg border border-dashed border-primary/35 bg-primary/[0.035]", compact ? "p-4" : "p-5 md:p-6")}>
        <p className="mb-1 text-xs font-medium text-primary">From memory first</p>
        <p className={cn("font-heading leading-snug text-foreground", compact ? "text-lg" : "text-xl md:text-[1.4rem]")}>
          {prompt}
        </p>
        <Textarea
          value={answer}
          onChange={(e) => onAnswer(e.target.value)}
          placeholder="Say it out loud, or jot it down here…"
          aria-label="Your answer"
          className="mt-4 min-h-24 bg-card text-[0.95rem]"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button onClick={() => setRevealed(true)}>
            <Eye /> {revealLabel}
          </Button>
          <span className="text-xs text-muted-foreground">
            {answer.trim() ? "Then compare yours with it." : "Answering out loud counts too."}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {answer.trim() && (
        <figure className="rounded-lg border-l-2 border-primary bg-muted/60 px-4 py-3">
          <figcaption className="mb-1 text-xs font-medium text-muted-foreground">Your answer</figcaption>
          <p className="text-sm whitespace-pre-wrap">{answer}</p>
        </figure>
      )}
      {children}
      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        <span className="mr-1 text-sm text-muted-foreground">How did you do?</span>
        {RATINGS.map((r) => (
          <button
            key={r.value}
            type="button"
            data-on={rating === r.value}
            aria-pressed={rating === r.value}
            onClick={() => onRate(r.value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-sm transition-colors hover:bg-muted",
              r.tone
            )}
          >
            <r.icon className="size-3.5" aria-hidden="true" />
            {r.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A small coloured dot for a rating (timeline, step list). */
export function RatingDot({ rating, className }: { rating?: Rating; className?: string }) {
  return (
    <span
      aria-label={rating ? RATINGS.find((r) => r.value === rating)?.label : "Not tried yet"}
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        rating === "got" ? "bg-success" : rating === "partly" ? "bg-warning" : rating === "missed" ? "bg-destructive" : "border border-muted-foreground/40",
        className
      )}
    />
  );
}
