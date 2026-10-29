"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, History, Loader2, Plus, Sparkles, Square, Wrench } from "lucide-react";
import type { ChatSummary } from "@/lib/api";
import { listChats, loadChat, refreshPages } from "@/app/actions";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Turn = { role: "user" | "assistant"; content: string; tools: string[] };
type Event =
  | { type: "session"; id: string }
  | { type: "text"; delta: string }
  | { type: "tool"; summary: string }
  | { type: "done"; text: string; costUsd: number | null }
  | { type: "error"; message: string };

const SESSION_KEY = "prep.chat.session";
const storage = {
  get: () => {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  },
  set: (id: string | null) => {
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // private window: the chat still works, it just isn't remembered
    }
  },
};

const STARTERS = [
  "Here's my solution for today's DSA problem: ",
  "Check my answer to the HLD question: ",
  "What should I do next today?",
];

/**
 * "Ask Claude": a right-side panel that talks to the Claude Code CLI running in this project.
 * It can read the prep data and record results (mark a problem cleared, log a trial…), but
 * can't edit files. One conversation = one CLI session, remembered across reloads.
 */
export function AiChat() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ChatSummary[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const openChat = useCallback(async (id: string | null) => {
    setError(null);
    setSessionId(id);
    storage.set(id);
    if (!id) return setTurns([]);
    const messages = await loadChat(id);
    if (!messages) {
      storage.set(null);
      setSessionId(null);
      return setTurns([]);
    }
    setTurns(messages.map((m) => ({ role: m.role, content: m.content, tools: m.tools ? m.tools.split("\n") : [] })));
  }, []);

  const loadedRef = useRef(false);
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    // First open: the last conversation comes back
    if (!loadedRef.current) {
      loadedRef.current = true;
      void openChat(storage.get());
    }
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  // Braces: scrollIntoView returns a Promise in current Chrome, and an effect may only return a cleanup
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    setError(null);
    setInput("");
    setBusy(true);
    setTurns((t) => [...t, { role: "user", content: text, tools: [] }, { role: "assistant", content: "", tools: [] }]);
    // Update only the reply being written (the last turn)
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => [...all.slice(0, -1), fn(all[all.length - 1])]);
    const abort = new AbortController();
    abortRef.current = abort;
    let recorded = false;
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, sessionId: sessionId ?? undefined, page: pathname }),
        signal: abort.signal,
      });
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let i;
        while ((i = buffer.indexOf("\n\n")) >= 0) {
          const chunk = buffer.slice(0, i);
          buffer = buffer.slice(i + 2);
          if (!chunk.startsWith("data: ")) continue;
          const e = JSON.parse(chunk.slice(6)) as Event;
          if (e.type === "session") {
            setSessionId(e.id);
            storage.set(e.id);
          } else if (e.type === "text") patch((t) => ({ ...t, content: t.content + e.delta }));
          else if (e.type === "tool") {
            if (/^chat-write\.sh/.test(e.summary)) recorded = true;
            patch((t) => ({ ...t, tools: [...t.tools, e.summary] }));
          } else if (e.type === "done") patch((t) => ({ ...t, content: e.text }));
          else if (e.type === "error") setError(e.message);
        }
      }
    } catch (e) {
      if (!abort.signal.aborted) setError(e instanceof Error ? e.message : "Something went wrong");
      else patch((t) => ({ ...t, content: `${t.content}\n\n_(stopped)_`.trim() }));
    } finally {
      setBusy(false);
      abortRef.current = null;
      // Claude changed prep data: the page behind the panel shows it
      if (recorded) await refreshPages();
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger render={<Button variant="outline" size="sm" />}>
        <Sparkles data-icon="inline-start" /> Ask Claude
      </SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b pr-12">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle>Ask Claude</SheetTitle>
            <div className="flex gap-1">
              <DropdownMenu
                onOpenChange={(o) => {
                  if (o) void listChats().then(setHistory);
                }}
              >
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Recent chats" disabled={busy} />}>
                  <History />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuLabel>Recent chats</DropdownMenuLabel>
                  {history.length === 0 && <DropdownMenuItem disabled>No chats yet</DropdownMenuItem>}
                  {history.map((c) => (
                    <DropdownMenuItem key={c.id} onClick={() => void openChat(c.id)}>
                      <span className="truncate">{c.title}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="ghost" size="icon-sm" aria-label="New chat" disabled={busy} onClick={() => void openChat(null)}>
                <Plus />
              </Button>
            </div>
          </div>
          <SheetDescription>
            Claude Code in this project. Give it your answer and it grades it and records the result. It can&apos;t edit files.
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4" aria-live="polite">
          {turns.length === 0 && (
            <div className="flex flex-col gap-2 text-sm text-muted-foreground">
              <p>Paste a DSA solution, answer a system design question, or ask what to do next.</p>
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setInput(s);
                    inputRef.current?.focus();
                  }}
                  className="rounded-lg border px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {s.trim().replace(/:$/, "…")}
                </button>
              ))}
            </div>
          )}
          {turns.map((t, i) =>
            t.role === "user" ? (
              <div key={i} className="ml-8 self-end rounded-2xl bg-muted px-3 py-2 text-sm whitespace-pre-wrap">
                {t.content}
              </div>
            ) : (
              <div key={i} className="flex flex-col gap-2 text-sm">
                {t.tools.length > 0 && (
                  <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                    {t.tools.map((tool, j) => (
                      <li key={j} className="flex min-w-0 items-center gap-1.5">
                        <Wrench className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate font-mono">{tool}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {t.content ? (
                  <Markdown>{t.content}</Markdown>
                ) : busy && i === turns.length - 1 ? (
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Thinking…
                  </span>
                ) : null}
              </div>
            )
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div ref={endRef} />
        </div>

        <form
          // In `pnpm dev`, Next's badge sits bottom-right: keep the send button clear of it
          className={cn("flex items-end gap-2 border-t p-3", process.env.NODE_ENV === "development" && "pr-16")}
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <label htmlFor="ai-chat-input" className="sr-only">
            Message Claude
          </label>
          <textarea
            ref={inputRef}
            id="ai-chat-input"
            name="message"
            autoComplete="off"
            rows={3}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends, Shift + Enter is a new line
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
            placeholder="Your answer or question… (Enter to send, Shift + Enter for a new line)"
            className="max-h-48 min-h-16 flex-1 resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          {busy ? (
            <Button type="button" size="icon" variant="outline" aria-label="Stop" onClick={() => abortRef.current?.abort()}>
              <Square />
            </Button>
          ) : (
            <Button type="submit" size="icon" aria-label="Send" disabled={!input.trim()}>
              <ArrowUp />
            </Button>
          )}
        </form>
      </SheetContent>
    </Sheet>
  );
}
