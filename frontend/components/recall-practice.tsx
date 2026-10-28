"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import type { GradedAnswer, ReviewCard } from "@/lib/api";
import { gradeCard } from "@/app/review/actions";
import { Markdown } from "@/components/markdown";
import { StatusBadge, type Tone } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const gradeTone: Record<string, Tone> = { correct: "success", partial: "warning", missed: "danger" };
const gradeLabel: Record<string, string> = { correct: "✅ Correct", partial: "🟡 Partly right", missed: "❌ Missed" };

/**
 * One due card at a time: answer from memory, Claude grades it, the card moves box.
 * The student never grades themselves; "I don't know" sends an empty answer (graded missed).
 */
export function RecallPractice({ cards: dueAtStart, initialGraded, goal }: { cards: ReviewCard[]; initialGraded: number; goal: number }) {
  // Frozen for the session: grading re-renders the page, and a graded card drops out of "due"
  const [cards] = useState(dueAtStart);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [graded, setGraded] = useState<GradedAnswer | null>(null);
  const [count, setCount] = useState(initialGraded);
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const answerRef = useRef<HTMLTextAreaElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const card = cards[index];

  // Keyboard flow: after a grade, Enter goes to the next card; on a new card, type straight away
  useEffect(() => {
    if (graded) nextRef.current?.focus();
    else answerRef.current?.focus();
  }, [graded, index]);

  const submit = (text: string) =>
    startTransition(async () => {
      setError(null);
      const r = await gradeCard(card.code, text);
      if (r.ok) {
        setGraded(r.graded);
        setCount((c) => c + 1);
      } else setError(r.error);
    });

  const next = () => {
    setGraded(null);
    setAnswer("");
    setIndex((i) => i + 1);
  };

  const goalMet = count >= goal;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Practise recall</h1>
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="tabular-nums">
            {goalMet ? `${count} done today. Goal met, stop whenever you like.` : `${count} of ${goal} for today`}
          </span>
          <span className="tabular-nums">{Math.max(cards.length - index - (graded ? 1 : 0), 0)} due left</span>
        </div>
        <Progress value={Math.min((count / goal) * 100, 100)} aria-label="Today's practice goal" />
      </div>

      {!card ? (
        <Card>
          <CardHeader>
            <CardTitle>No cards due</CardTitle>
            <CardDescription>Every due card is answered. New ones come due tomorrow.</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button nativeButton={false} render={<Link href="/" />}>
              Back to Today
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-2">
              <StatusBadge>{card.type}</StatusBadge>
              <span className="tabular-nums">
                {card.code} · box {card.box}
              </span>
            </CardDescription>
            <CardTitle className="text-lg leading-snug font-medium">
              <Markdown>{card.cue}</Markdown>
            </CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            {!graded ? (
              <form
                className="flex flex-col gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (answer.trim() && !busy) submit(answer.trim());
                }}
              >
                <label className="text-sm font-medium" htmlFor="recall-answer">
                  Your answer
                </label>
                <textarea
                  ref={answerRef}
                  id="recall-answer"
                  name="answer"
                  autoComplete="off"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    // Ctrl/⌘ + Enter submits
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && answer.trim() && !busy) submit(answer.trim());
                  }}
                  placeholder="Say it out loud first, then type what you said…"
                  rows={5}
                  disabled={busy}
                  className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" disabled={busy || !answer.trim()}>
                    {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
                    {busy ? "Claude is grading…" : "Check my answer"}
                  </Button>
                  <Button type="button" variant="ghost" disabled={busy} onClick={() => submit("")}>
                    I don&apos;t know
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    {busy ? "about 10–20 seconds" : "Ctrl + Enter to send · closed book"}
                  </span>
                </div>
              </form>
            ) : (
              <div className="flex flex-col gap-3 text-sm">
                {answer.trim() && <p className="whitespace-pre-wrap rounded-lg bg-muted px-3 py-2">{answer}</p>}
                <StatusBadge tone={gradeTone[graded.grade]} className="w-fit">
                  {gradeLabel[graded.grade]}
                </StatusBadge>
                <Markdown>{graded.feedback}</Markdown>
                <div className="rounded-lg border px-3 py-2">
                  <div className="mb-1 text-xs font-medium text-muted-foreground">Model answer</div>
                  <Markdown>{graded.modelAnswer}</Markdown>
                </div>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {graded.retired
                    ? "Learnt: this card is retired."
                    : `Now in box ${graded.box} · comes back ${graded.nextDue}`}
                </p>
              </div>
            )}
            <div aria-live="polite" className="text-sm text-destructive">
              {error}
            </div>
          </CardContent>

          {graded && (
            <CardFooter className="justify-end">
              <Button ref={nextRef} onClick={next}>
                {index + 1 < cards.length ? "Next card" : "Finish"} <ArrowRight data-icon="inline-end" />
              </Button>
            </CardFooter>
          )}
        </Card>
      )}
    </div>
  );
}
