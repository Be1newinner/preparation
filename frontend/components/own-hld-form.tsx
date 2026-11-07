"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import type { OwnHldResult, StoryTrack } from "@/lib/api";
import { ROUND } from "@/lib/rounds";
import { submitOwnHld } from "@/app/hld/check/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Similar = Extract<OwnHldResult, { status: "similar" }>["similar"];

const field =
  "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60";

/** HLD → HLD check / System design → SD check: paste a design practised elsewhere, in detail. */
export function OwnHldForm({ track }: { track: StoryTrack }) {
  const r = ROUND[track];
  const router = useRouter();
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
    <Card>
      <CardHeader>
        <CardTitle>Practised {track === "fsd" ? "a frontend design" : "an HLD"} somewhere else?</CardTitle>
        <CardDescription>
          Write it here in detail: {r.bar}. Claude checks the titles for a similar one, finds the mistakes at the SDE-2 bar, writes the
          corrected {r.design}, then questions you on it. It counts as cleared for today only if you pass; either way it is saved (database +
          markdown).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setSimilar(null);
            send(false);
          }}
        >
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setSimilar(null);
            }}
            placeholder={`Title, e.g. ${r.titleExample}`}
            aria-label={`${r.design} title`}
            disabled={busy}
            maxLength={150}
            className={field}
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Your full ${r.design} (markdown is fine)…`}
            aria-label={`Your ${r.design}`}
            rows={12}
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
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={busy || title.trim().length < 3 || text.trim().length < 300}>
              {busy && <Loader2 className="animate-spin" />}
              {busy ? "Claude is reviewing it…" : `Review my ${r.design} and start the check`}
            </Button>
            <span className="text-xs text-muted-foreground">
              {busy ? "about 30–60 seconds" : text.trim().length < 300 ? `${text.trim().length}/300 characters minimum: give it in detail` : "Closed book from here on"}
            </span>
          </div>
          {error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
        </form>
      </CardContent>
    </Card>
  );
}
