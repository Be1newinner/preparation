"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronRight, Loader2 } from "lucide-react";
import type { OwnHldResult, StoryTrack } from "@/lib/api";
import { ROUND } from "@/lib/rounds";
import { submitOwnHld } from "@/app/hld/check/actions";
import { Button } from "@/components/ui/button";

type Similar = Extract<OwnHldResult, { status: "similar" }>["similar"];

const field =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";

/** Collapsible form to log a design practised outside the daily lessons. */
export function OwnHldForm({ track }: { track: StoryTrack }) {
  const r = ROUND[track];
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [similar, setSimilar] = useState<Similar | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();

  const send = (force: boolean) =>
    startTransition(async () => {
      setError(null);
      const res = await submitOwnHld(title.trim(), text.trim(), force, track);
      if (!res.ok) return setError(res.error);
      if (res.result.status === "similar") return setSimilar(res.result.similar);
      router.push(`${r.base}/check/${res.result.number}`);
    });

  return (
    <div className="rounded-xl border bg-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none rounded-xl"
      >
        <ChevronRight className={`size-4 text-muted-foreground transition-transform duration-150 ${open ? "rotate-90" : ""}`} aria-hidden="true" />
        <span>Practised {track === "fsd" ? "a frontend design" : "an HLD"} elsewhere? Log it for review</span>
      </button>
      {open && (
        <div className="border-t px-4 py-4">
          <p className="mb-3 text-sm text-muted-foreground">
            Include {r.bar}. Claude checks for duplicates, reviews at the SDE-2 bar, and quizzes you on it.
          </p>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setSimilar(null);
              send(false);
            }}
          >
            <input
              name="title"
              autoComplete="off"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setSimilar(null);
              }}
              placeholder={`Title, e.g. ${r.titleExample}…`}
              aria-label={`${r.design} title`}
              disabled={busy}
              maxLength={150}
              className={field}
            />
            <textarea
              name="design"
              autoComplete="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Your full ${r.design} (markdown is fine)…`}
              aria-label={`Your ${r.design}`}
              rows={8}
              disabled={busy}
              className={field}
            />
            {similar && (
              <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
                <p className="font-medium">Something similar is already here:</p>
                <ul className="mt-1 list-inside list-disc">
                  {similar.map((s) => (
                    <li key={`${s.where}-${s.number}`}>
                      {s.where === "story" && s.number ? (
                        <Link href={`${r.base}/check/${s.number}`} className="underline">
                          Story #{s.number} · {s.title}
                        </Link>
                      ) : (
                        <span>Plan #{s.number} · {s.title}</span>
                      )}{" "}
                      <span className="text-muted-foreground">— {s.why}</span>
                    </li>
                  ))}
                </ul>
                <Button type="button" variant="outline" size="sm" className="mt-2" disabled={busy} onClick={() => send(true)}>
                  Check mine anyway
                </Button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={busy || title.trim().length < 3 || text.trim().length < 300}>
                {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
                {busy ? "Reviewing…" : `Review and start check`}
              </Button>
              <span className="text-xs text-muted-foreground tabular-nums">
                {busy ? "About 30–60 seconds" : text.trim().length < 300 ? `${text.trim().length}/300 chars minimum` : "Closed book from here on"}
              </span>
            </div>
            {error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
          </form>
        </div>
      )}
    </div>
  );
}
