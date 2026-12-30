"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { ArrowUp, AudioLines, History, Loader2, Plus, Sparkles, Square, Wrench, X } from "lucide-react";
import type { ChatSummary, PageAnnotation } from "@/lib/api";
import { loadChat, refreshPages } from "@/app/actions";
import { invalidateSwrTags, syncSwrVersions } from "@/lib/swr";
import {
  ANNOTATIONS_CHANGED_EVENT,
  ASK_SELECTION_EVENT,
  OPEN_ANNOTATION_CHAT_EVENT,
  dispatchAnnotationsChanged,
  type AnnotationsChangedDetail,
  type AskSelectionDetail,
  type OpenAnnotationChatDetail,
} from "@/lib/annotation-events";
import type { TextAnchor } from "@/lib/text-anchor";
import { Markdown } from "@/components/markdown";
import { VoiceChat } from "@/components/voice-chat";
import { WakeWord } from "@/components/wake-word";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { AskEvents, AskResult, Opening } from "@/lib/voice/engine";
import { ASSISTANT_NAME, greetingFor } from "@/lib/voice/lara";
import { findDestination, type ProblemRef } from "@/lib/voice/navigate";
import { readBrowserTab, tabIntent, tabNote } from "@/lib/browser-tab";
import { clipboardIntent, clipboardNote, readClipboard } from "@/lib/clipboard";
import { cn } from "@/lib/utils";

type Turn = { role: "user" | "assistant"; content: string; tools: string[] };
type StreamEvent =
  | { type: "session"; id: string }
  | { type: "text"; delta: string }
  | { type: "tool"; summary: string }
  | { type: "annotation"; annotation: PageAnnotation }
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

/**
 * What the page behind the panel is about, e.g. "LC 567 · Permutation in String", read from the
 * page's own heading (the panel is portalled outside <main>). Null on the home page.
 */
function pageLabel(pathname: string): string | null {
  if (pathname === "/") return null;
  const h1 = document.querySelector("main h1");
  // Join the heading's parts (the "LC 567" badge, the title…) so they don't run together
  const parts = h1 ? Array.from(h1.childNodes, (n) => n.textContent?.trim() ?? "").filter(Boolean) : [];
  return parts.join(" · ") || pathname;
}

async function loadProblems(): Promise<ProblemRef[]> {
  const res = await fetch("/api/v1/dsa/problems");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).data;
}

const STARTERS = [
  "Here's my solution for today's DSA problem: ",
  "Check my answer to the HLD question: ",
  "What should I do next today?",
];

/**
 * "Ask Lara": a right-side panel that talks to the Claude Code CLI running in this project.
 * It can read the prep data and record results (mark a problem cleared, log a trial…), but
 * can only edit files in lld/. One conversation = one CLI session, remembered across reloads.
 * "Voice chat" next to it is the same conversation, spoken: each turn goes through send() too.
 */
export function AiChat({ hosted = false }: { hosted?: boolean }) {
  const pathname = usePathname() ?? "/"; // null only on Pages Router pages; this app has only API routes there
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);
  const [opening, setOpening] = useState<Opening>();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: history = [], mutate: mutateHistory } = useSWR<ChatSummary[]>(
    open ? `/api/v1/chat/sessions?page=${encodeURIComponent(pathname)}` : null
  );
  // The page the chat was opened on; it heads the first message of a new chat
  const [context, setContext] = useState<string | null>(null);
  const [pendingAnchor, setPendingAnchor] = useState<(TextAnchor & { scopeKey: string }) | null>(null);
  const [activeAnnotation, setActiveAnnotation] = useState<{ id: string; scopeKey: string; quote: string } | null>(null);
  const busyRef = useRef(false);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);
  const abortRef = useRef<AbortController | null>(null);
  /** The clipboard text this chat was last given, so it isn't sent twice */
  const sharedClipRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const openChat = useCallback(async (id: string | null) => {
    setError(null);
    sharedClipRef.current = null;
    setSessionId(id);
    storage.set(id);
    setPendingAnchor(null);
    if (!id) {
      setActiveAnnotation(null);
      return setTurns([]);
    }
    try {
      const loaded = await loadChat(id);
      if (!loaded) {
        storage.set(null);
        setSessionId(null);
        setActiveAnnotation(null);
        return setTurns([]);
      }
      setActiveAnnotation(loaded.annotation);
      setTurns(loaded.messages.map((m) => ({ role: m.role, content: m.content, tools: m.tools ? m.tools.split("\n") : [] })));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load this chat.");
    }
  }, []);

  const loadedRef = useRef(false);
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    resume();
    setTimeout(() => inputRef.current?.focus(), 50);
  };
  const resume = () => {
    setContext(pageLabel(pathname));
    // First open (or retry if an earlier load failed): the last conversation comes back
    const savedId = storage.get();
    if (!loadedRef.current || (!busy && turns.length === 0 && savedId)) {
      loadedRef.current = true;
      void openChat(savedId);
    }
  };

  useEffect(() => {
    const onAskSelection = (ev: Event) => {
      const { anchor } = (ev as CustomEvent<AskSelectionDetail>).detail;
      setOpen(true);
      if (busyRef.current) {
        setError("Stop or wait for the current reply before starting a highlighted question.");
        return;
      }
      loadedRef.current = true;
      setContext(pageLabel(pathname));
      void openChat(null).then(() => {
        setPendingAnchor(anchor);
        setTimeout(() => inputRef.current?.focus(), 60);
      });
    };

    const onOpenAnnotation = (ev: Event) => {
      const detail = (ev as CustomEvent<OpenAnnotationChatDetail>).detail;
      setOpen(true);
      if (busyRef.current) {
        setError("Stop or wait for the current reply before switching to this highlight.");
        return;
      }
      loadedRef.current = true;
      void openChat(detail.sessionId).then(() => {
        setActiveAnnotation({ id: detail.annotationId, scopeKey: detail.scopeKey, quote: detail.quote });
        setTimeout(() => inputRef.current?.focus(), 60);
      });
    };

    const onChanged = (ev: Event) => {
      const { deletedId } = (ev as CustomEvent<AnnotationsChangedDetail>).detail ?? {};
      if (deletedId) {
        setActiveAnnotation((curr) => (curr?.id === deletedId ? null : curr));
      }
    };

    window.addEventListener(ASK_SELECTION_EVENT, onAskSelection);
    window.addEventListener(OPEN_ANNOTATION_CHAT_EVENT, onOpenAnnotation);
    window.addEventListener(ANNOTATIONS_CHANGED_EVENT, onChanged);
    return () => {
      window.removeEventListener(ASK_SELECTION_EVENT, onAskSelection);
      window.removeEventListener(OPEN_ANNOTATION_CHAT_EVENT, onOpenAnnotation);
      window.removeEventListener(ANNOTATIONS_CHANGED_EVENT, onChanged);
    };
  }, [openChat, pathname]);

  // Braces: scrollIntoView returns a Promise in current Chrome, and an effect may only return a cleanup
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  /** Sends one message, typed or (with `voice`) spoken, and follows the reply as it is written. */
  const send = async (typed: string, voice?: AskEvents, cutOffAt?: string): Promise<AskResult> => {
    if (!typed.trim()) return { text: "" };
    // The ref, not `busy`: a spoken question may follow a cancelled one before the next render
    if (abortRef.current) return { text: "", error: "Lara is still answering your last message." };
    const abort = new AbortController();
    abortRef.current = abort;
    setBusy(true);
    // "Navigate to LC 875": no need to ask Claude
    const place = await findDestination(typed, pathname, loadProblems).catch(() => null);
    if (place) {
      if (!voice) setInput("");
      setTurns((t) => [...t, { role: "user", content: typed, tools: [] }, { role: "assistant", content: place.say, tools: [] }]);
      if (place.href) {
        router.push(place.href);
        setContext(null); // it named the page they were on before
        window.focus(); // asked for from the floating window
      }
      setBusy(false);
      abortRef.current = null;
      return { text: place.say };
    }
    // "Look at my LeetCode tab": add that page
    const tab = hosted ? null : tabIntent(typed);
    if (tab) {
      voice?.tool("Looking at your browser tab");
      typed = `${typed}\n\n${tabNote(tab.site, await readBrowserTab(tab.site))}`;
    }
    // "How is my code?" without the code: add what they copied
    const intent = tab ? null : clipboardIntent(typed);
    const clip = intent && clipboardNote(intent, await readClipboard(), sharedClipRef.current);
    if (clip) typed = `${typed}\n\n${clip.note}`;
    if (clip?.shared) voice?.tool("Looking at what you copied");
    const anchorToSend = pendingAnchor;
    const annotationToSend = activeAnnotation;
    const isAnchored = Boolean(anchorToSend || annotationToSend);
    const text = !sessionId && context && !isAnchored ? `Page: ${context}\n\n${typed}` : typed;
    const bubbleText = anchorToSend ? `> "${anchorToSend.quote}"\n\n${typed}` : text;
    setError(null);
    if (!voice) setInput("");
    setTurns((t) => [...t, { role: "user", content: bubbleText, tools: [] }, { role: "assistant", content: "", tools: [] }]);
    // Update only the reply being written (the last turn)
    const patch = (fn: (t: Turn) => Turn) => setTurns((all) => [...all.slice(0, -1), fn(all[all.length - 1])]);
    let recorded = false;
    const result: AskResult = { text: "" };
    const failed = (message: string) => {
      result.error = message;
      setError(message);
    };
    try {
      // Same origin: the API is served by this app (pages/api/v1), so no relay is needed
      const res = await fetch("/api/v1/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          sessionId: sessionId ?? undefined,
          page: pathname,
          ...(voice ? { voice: true, cutOffAt: cutOffAt?.slice(0, 600) } : {}),
          ...(anchorToSend ? { anchor: anchorToSend } : {}),
          ...(annotationToSend ? { annotationId: annotationToSend.id } : {}),
        }),
        signal: abort.signal,
      });
      // Validation and other errors come back as JSON, not as a stream
      if (!res.ok || !res.body) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? `HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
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
          const e = JSON.parse(chunk.slice(6)) as StreamEvent;
          if (e.type === "session") {
            setSessionId(e.id);
            storage.set(e.id);
          } else if (e.type === "text") {
            voice?.delta(e.delta);
            patch((t) => ({ ...t, content: t.content + e.delta }));
          } else if (e.type === "tool") {
            if (/^chat-write\.sh/.test(e.summary)) recorded = true;
            voice?.tool(e.summary);
            patch((t) => ({ ...t, tools: [...t.tools, e.summary] }));
          } else if (e.type === "annotation") {
            setPendingAnchor(null);
            setActiveAnnotation({ id: e.annotation.id, scopeKey: e.annotation.scopeKey, quote: e.annotation.quote });
            dispatchAnnotationsChanged({ annotation: e.annotation });
          } else if (e.type === "done") {
            result.text = e.text;
            if (clip?.shared) sharedClipRef.current = clip.shared;
            patch((t) => ({ ...t, content: e.text }));
          } else if (e.type === "error") failed(e.message);
        }
      }
    } catch (e) {
      if (!abort.signal.aborted) failed(e instanceof Error ? e.message : "Something went wrong");
      else patch((t) => ({ ...t, content: `${t.content}\n\n_(stopped)_`.trim() }));
    } finally {
      setBusy(false);
      abortRef.current = null;
      void invalidateSwrTags(["chat"]);
      // Claude changed prep data: sync server cache tags and refresh the page behind the panel
      if (recorded) {
        await syncSwrVersions();
        await refreshPages();
      }
      if (!voice) setTimeout(() => inputRef.current?.focus(), 0);
    }
    return result;
  };

  return (
    <>
    {/* Needs the speech helper on this machine, so not on Vercel */}
    {!hosted && (
      <Button
        variant="ghost"
        size="sm"
        aria-pressed={voiceOn}
        title={`Talk to ${ASSISTANT_NAME}`}
        disabled={busy && !voiceOn}
        onClick={() => {
          if (!voiceOn) resume();
          setOpening(undefined);
          setVoiceOn(!voiceOn);
        }}
      >
        <AudioLines data-icon="inline-start" aria-hidden="true" /> Voice chat
      </Button>
    )}
    {!hosted && (
      <WakeWord
        paused={voiceOn || busy}
        onWake={(question) => {
          resume();
          setOpening({ greeting: greetingFor(), question });
          setVoiceOn(true);
        }}
      />
    )}
    {voiceOn && <VoiceChat opening={opening} ask={send} cancelAsk={() => abortRef.current?.abort()} onClose={() => setVoiceOn(false)} />}
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger render={<Button variant="ghost" size="sm" />}>
        <Sparkles data-icon="inline-start" aria-hidden="true" /> Ask Lara
      </SheetTrigger>
      <SheetContent side="right" className="gap-0 overscroll-contain p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b pr-12">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle>Ask Lara</SheetTitle>
            <div className="flex gap-1">
              <DropdownMenu
                onOpenChange={(o) => {
                  if (o) void mutateHistory();
                }}
              >
                <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label="Recent chats on this page" disabled={busy} />}>
                  <History />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Recent chats on this page</DropdownMenuLabel>
                    {history.length === 0 && <DropdownMenuItem disabled>No chats on this page yet</DropdownMenuItem>}
                    {history.map((c) => (
                      <DropdownMenuItem key={c.id} onClick={() => void openChat(c.id)}>
                        <span className="truncate">{c.title}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="ghost" size="icon-sm" aria-label="New chat" disabled={busy}
                onClick={() => {
                  setContext(pageLabel(pathname));
                  void openChat(null);
                }}
              >
                <Plus />
              </Button>
            </div>
          </div>
          <SheetDescription>
            {hosted
              ? "Ask questions about the current page or highlighted text."
              : "Your study assistant, running Claude Code in this project. Give her your answer: she grades it and records the result. She can edit files only in lld/."}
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
            Message Lara
          </label>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {pendingAnchor ? (
              <span className="flex min-w-0 max-w-full items-center gap-1 self-start rounded-md bg-amber-100/80 py-0.5 pr-1 pl-2 text-xs text-amber-900 dark:bg-amber-400/20 dark:text-amber-200">
                <span className="truncate">Selected: &ldquo;{pendingAnchor.quote}&rdquo;</span>
                <button
                  type="button"
                  aria-label="Clear selected text"
                  onClick={() => setPendingAnchor(null)}
                  className="rounded p-0.5 hover:bg-background/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ) : activeAnnotation ? (
              <span className="flex min-w-0 max-w-full items-center gap-1 self-start rounded-md bg-amber-100/80 py-0.5 pr-1 pl-2 text-xs text-amber-900 dark:bg-amber-400/20 dark:text-amber-200">
                <span className="truncate">Highlight: &ldquo;{activeAnnotation.quote}&rdquo;</span>
                <button
                  type="button"
                  aria-label="Detach highlight and start new chat"
                  disabled={busy}
                  onClick={() => {
                    setContext(pageLabel(pathname));
                    void openChat(null);
                  }}
                  className="rounded p-0.5 hover:bg-background/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              </span>
            ) : (
              turns.length === 0 &&
              context && (
                <span className="flex min-w-0 items-center gap-1 self-start rounded-md bg-muted py-0.5 pr-1 pl-2 text-xs text-muted-foreground">
                  <span className="truncate">Page: {context}</span>
                  <button
                    type="button"
                    aria-label="Don't include the page"
                    onClick={() => setContext(null)}
                    className="rounded p-0.5 hover:bg-background focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </span>
              )
            )}
            <textarea
              ref={inputRef}
              id="ai-chat-input"
              name="message"
              autoComplete="off"
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                // Enter alone sends; Shift + Enter and Alt + Enter are a new line
                if (e.altKey) {
                  // Browsers don't type a newline for Alt + Enter: insert it (keeps undo working)
                  e.preventDefault();
                  const el = e.currentTarget;
                  if (!document.execCommand("insertText", false, "\n")) {
                    const { selectionStart: s, selectionEnd: end } = el;
                    setInput(el.value.slice(0, s) + "\n" + el.value.slice(end));
                    requestAnimationFrame(() => el.setSelectionRange(s + 1, s + 1));
                  }
                } else if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              placeholder="Your answer or question… (Enter to send, Shift/Alt + Enter for a new line)"
              className="max-h-48 min-h-16 w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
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
    </>
  );
}
