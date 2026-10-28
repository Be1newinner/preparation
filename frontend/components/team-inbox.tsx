"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { sendToTeam } from "@/app/team/actions";
import { Button } from "@/components/ui/button";

/** "Tell the team": the student's inbox, read first every night. */
export function TeamMessageForm() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const send = () =>
    start(async () => {
      setError(null);
      const r = await sendToTeam(text.trim());
      if (r.ok) {
        setText("");
        setSent(true);
      } else setError(r.error);
    });

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() && !busy) send();
      }}
    >
      <label className="text-sm font-medium" htmlFor="team-message">
        Message
      </label>
      <textarea
        id="team-message"
        name="message"
        autoComplete="off"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSent(false);
        }}
        placeholder="e.g. SD studies are too long on weekdays…"
        rows={3}
        disabled={busy}
        className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy || !text.trim()}>
          {busy && <Loader2 className="animate-spin" data-icon="inline-start" />}
          {busy ? "Sending…" : "Send to the team"}
        </Button>
        <span aria-live="polite" className="text-sm text-muted-foreground">
          {error ? <span className="text-destructive">{error}</span> : sent ? "Sent. The team reads it tonight." : ""}
        </span>
      </div>
    </form>
  );
}

/** Veto a decision: two clicks (ask, then confirm), because the team reverts it tonight. */
export function VetoButton({ number, pending }: { number: number; pending: boolean }) {
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState(pending);
  const [busy, start] = useTransition();

  if (done) return <span className="text-xs whitespace-nowrap text-muted-foreground">Veto sent: undone tonight</span>;
  if (!asking)
    return (
      <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
        Veto
      </Button>
    );
  return (
    <div className="flex items-center gap-1.5">
      <Button
        size="sm"
        variant="destructive"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const r = await sendToTeam(`VETO D${number}`);
            if (r.ok) setDone(true);
          })
        }
      >
        {busy ? "Sending…" : `Veto D${number}`}
      </Button>
      <Button size="sm" variant="ghost" disabled={busy} onClick={() => setAsking(false)}>
        Keep it
      </Button>
    </div>
  );
}
