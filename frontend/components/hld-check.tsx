"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import type { HldCheck } from "@/lib/api";
import { ROUND } from "@/lib/rounds";
import { startCheck, submitAnswer, submitWriteUp, type CheckResult } from "@/app/hld/check/actions";
import { Markdown } from "@/components/markdown";
import { StatusBadge, type Tone } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const gradeTone: Record<string, Tone> = { correct: "success", partial: "warning", missed: "danger" };
const gradeLabel: Record<string, string> = { correct: "✅ correct", partial: "🟡 partial", missed: "❌ missed" };

function TextBox({
  label,
  placeholder,
  submitLabel,
  busy,
  onSubmit,
}: {
  label: string;
  placeholder: string;
  submitLabel: string;
  busy: boolean;
  onSubmit: (text: string) => void;
}) {
  const [text, setText] = useState("");
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onSubmit(text.trim());
      }}
    >
      <label className="text-sm font-medium" htmlFor="hld-text">
        {label}
      </label>
      <textarea
        id="hld-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Ctrl/⌘ + Enter submits
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && text.trim() && !busy) onSubmit(text.trim());
        }}
        placeholder={placeholder}
        rows={6}
        disabled={busy}
        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy || !text.trim()}>
          {busy && <Loader2 className="animate-spin" />}
          {busy ? "Claude is reading it…" : submitLabel}
        </Button>
        <span className="text-xs text-muted-foreground">{busy ? "about 10–20 seconds" : "Ctrl + Enter to send · closed book"}</span>
      </div>
    </form>
  );
}

export function HldCheckView({ initial }: { initial: HldCheck }) {
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const n = state.story.number;
  const passed = state.story.status === "passed";
  const round = ROUND[state.story.track];

  const run = (action: () => Promise<CheckResult>) =>
    startTransition(async () => {
      setError(null);
      const r = await action();
      if (r.ok) setState(r.state);
      else setError(r.error);
    });

  return (
    <div className="flex flex-col gap-4">
      {passed && (
        <div className="flex items-start gap-3 rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" />
          <div>
            <strong>Passed on {state.story.passedAt}: this story is learnt.</strong>
            {state.lastNote && <p className="mt-1">{state.lastNote}</p>}
            <p className="mt-1">
              That counts as your {round.section} class being over. <Link href="/scheduler" className="underline">See what the next lesson waits for</Link> ·{" "}
              <Link href={`${round.base}/check`} className="underline">Next story</Link>
            </p>
          </div>
        </div>
      )}

      {state.turns.map((t, i) => (
        <Card key={t.id} size="sm">
          <CardHeader>
            <CardDescription>Question {i + 1}</CardDescription>
            <CardTitle className="text-base font-medium">{t.question}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p className="whitespace-pre-wrap rounded-lg bg-muted px-3 py-2">{t.answer}</p>
            <div className="flex flex-col gap-2">
              <StatusBadge tone={gradeTone[t.grade]} className="w-fit">
                {gradeLabel[t.grade]}
              </StatusBadge>
              {t.feedback && <Markdown>{t.feedback}</Markdown>}
            </div>
          </CardContent>
        </Card>
      ))}

      {!passed && state.needsWriteUp && (
        <Card>
          <CardHeader>
            <CardTitle>Step 1 · Write it in your own words</CardTitle>
            <CardDescription>
              Closed book, about 4 lines: (1) what breaks and why, with a number · (2) the fix · (3) one trade-off. It&apos;s saved
              exactly as you type it, then the questions start.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TextBox
              label="Your write-up"
              placeholder="What breaks and why… the fix… one trade-off…"
              submitLabel="Save and start the questions"
              busy={busy}
              onSubmit={(text) => run(() => submitWriteUp(n, text))}
            />
          </CardContent>
        </Card>
      )}

      {!passed && state.pendingQuestion && (
        <Card className="ring-2 ring-primary/30">
          <CardHeader>
            <CardDescription>Question {state.turns.length + 1}</CardDescription>
            <CardTitle className="text-base font-medium">{state.pendingQuestion}</CardTitle>
          </CardHeader>
          <CardContent>
            {/* key: a fresh, empty box for every new question */}
            <TextBox
              key={state.pendingQuestion + state.turns.length}
              label="Your answer"
              placeholder="Say it like you would in the interview: the mechanism and the reason."
              submitLabel="Submit answer"
              busy={busy}
              onSubmit={(text) => run(() => submitAnswer(n, text))}
            />
          </CardContent>
        </Card>
      )}

      {!passed && !state.needsWriteUp && !state.pendingQuestion && (
        <Card>
          <CardHeader>
            <CardTitle>{state.stopped ? "Enough for today: the check stays open" : state.turns.length ? "Ready for the next question" : "Step 2 · The questions"}</CardTitle>
            <CardDescription>
              {state.stopped
                ? "It comes back in your next lessons. Read the feedback above, then try again later or tomorrow."
                : `Claude asks one question at a time and grades each answer. The story is learnt once at least ${state.minQuestions} questions each end on a correct answer and Claude is satisfied.`}
              {state.lastNote && <span className="mt-1 block">{state.lastNote}</span>}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button disabled={busy} onClick={() => run(() => startCheck(n))}>
              {busy && <Loader2 className="animate-spin" />}
              {busy ? "Claude is picking a question…" : state.stopped ? "Try again anyway" : "Ask me"}
            </Button>
          </CardContent>
        </Card>
      )}

      {error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}

      {!passed && state.turns.length > 0 && state.blockers.length > 0 && (
        <div className="text-xs text-muted-foreground">
          <p className="font-medium">Still needed to pass:</p>
          <ul className="list-inside list-disc">
            {state.blockers.map((b) => (
              <li key={b}>{b.replace(" (POST /stories/<n>/write-up)", "")}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
