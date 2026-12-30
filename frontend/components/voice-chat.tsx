"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight, Eye, Mic, Pause, PictureInPicture2, Play, Square, X } from "lucide-react";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { VoiceOrb } from "@/components/voice-orb";
import { ASSISTANT_NAME } from "@/lib/voice/lara";
import { canFloat, isDesktop, openFloat } from "@/lib/voice/float";
import { VoiceEngine, type Ask, type Opening, type VisualPart, type VoiceState } from "@/lib/voice/engine";

const LABEL: Record<VoiceState, string> = {
  starting: "Starting",
  listening: "Listening",
  transcribing: "Got it",
  thinking: "Thinking",
  speaking: "Speaking",
  paused: "Paused",
  failed: "Voice chat stopped",
};
const ORB_ACTION: Record<VoiceState, string> = {
  starting: "Starting voice chat",
  listening: "Send what I said now",
  transcribing: "Cancel",
  thinking: "Cancel this question",
  speaking: `Interrupt ${ASSISTANT_NAME}`,
  paused: "Resume listening",
  failed: "Voice chat stopped",
};

/** Subtitles follow the newest words: a long answer keeps its end. */
function tail(text: string, max = 180): string {
  if (text.length <= max) return text;
  const cut = text.slice(-max);
  return `…${cut.slice(cut.indexOf(" "))}`;
}

/**
 * The floating voice conversation (Ask Lara's "Voice chat"). Speech happens in VoiceEngine; this
 * draws the orb, subtitles of both sides, and the pop-up for code, output, tables and diagrams, which
 * dims the page but leaves the orb usable, so the talk goes on while the student looks.
 */
export function VoiceChat({
  ask,
  cancelAsk,
  onClose,
  opening,
}: {
  ask: Ask;
  cancelAsk: () => void;
  onClose: () => void;
  /** Set when it was opened by "Hey Lara"; read once, at the start */
  opening?: Opening;
}) {
  const [state, setState] = useState<VoiceState>("starting");
  const [caption, setCaption] = useState("");
  const [heard, setHeard] = useState("");
  const [visuals, setVisuals] = useState<VisualPart[]>([]);
  const [shown, setShown] = useState(0);
  const [visualOpen, setVisualOpen] = useState(false);
  const engineRef = useRef<VoiceEngine | null>(null);
  const freshReply = useRef(true);
  const openingRef = useRef(opening);
  // The engine outlives renders: always call the newest functions
  const latest = useRef({ ask, cancelAsk, onClose });
  useEffect(() => {
    latest.current = { ask, cancelAsk, onClose };
  });

  useEffect(() => {
    let count = 0;
    const engine = new VoiceEngine({
      ask: (...args) => latest.current.ask(...args),
      cancelAsk: () => latest.current.cancelAsk(),
      onSleep: () => latest.current.onClose(),
      onState: setState,
      onCaption: setCaption,
      onHeard: (text) => {
        setHeard(text);
        if (!text) setCaption(""); // a new turn: Claude's last words make room
      },
      onReply: () => {
        freshReply.current = true;
      },
      onShow: (v) => {
        // The last reply's pop-up stays available until this one has something to show
        if (freshReply.current) {
          freshReply.current = false;
          count = 0;
          setVisuals([v]);
        } else setVisuals((all) => [...all, v]);
        setShown(count++);
        setVisualOpen(true);
      },
    }, openingRef.current);
    engineRef.current = engine;
    void engine.start();
    return () => engine.close();
  }, []);

  // Away from the dashboard she moves to a small window on top of everything, and back on return
  const [float, setFloat] = useState<Window | null>(null);
  const floatRef = useRef<Window | "opening" | null>(null);
  const popOut = useCallback(async () => {
    if (floatRef.current) return;
    floatRef.current = "opening";
    const w = await openFloat();
    if (floatRef.current !== "opening") return w?.close(); // back already, or the chat ended
    floatRef.current = w;
    setFloat(w);
    w?.addEventListener("pagehide", () => {
      if (floatRef.current !== w) return;
      floatRef.current = null;
      setFloat(null);
    });
  }, []);
  const popIn = useCallback(() => {
    const w = floatRef.current;
    floatRef.current = null;
    setFloat(null);
    if (w && w !== "opening") w.close();
  }, []);
  useEffect(() => {
    const auto = "enterpictureinpicture" as MediaSessionAction;
    const setAuto = (handler: (() => void) | null) => {
      try {
        // Chrome calls this when you switch to another tab while the page uses the microphone
        navigator.mediaSession.setActionHandler(auto, handler);
      } catch {
        // not supported: the button still works
      }
    };
    const away = () => {
      if (!document.hasFocus()) void popOut();
    };
    const back = () => {
      if (!document.hidden) popIn();
    };
    const later = setTimeout(() => isDesktop() && away(), 200); // called by name from another app
    const onBlur = () => void setTimeout(away, 200);
    if (isDesktop()) {
      window.addEventListener("blur", onBlur);
      window.addEventListener("focus", popIn);
    } else {
      setAuto(() => void popOut());
      document.addEventListener("visibilitychange", back);
    }
    return () => {
      clearTimeout(later);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", popIn);
      document.removeEventListener("visibilitychange", back);
      if (!isDesktop()) setAuto(null);
      popIn();
    };
  }, [popOut, popIn]);

  const level = useCallback(() => engineRef.current?.level() ?? 0, []);
  const visual = visuals[shown];
  const canPause = state === "listening" || state === "paused";

  return (
    <>
      {/* trap-focus, not modal: the orb below stays clickable while the pop-up is open */}
      <Dialog.Root open={visualOpen && Boolean(visual) && !float} onOpenChange={setVisualOpen} modal="trap-focus" disablePointerDismissal>
        <Dialog.Portal>
          <Dialog.Backdrop
            onClick={() => setVisualOpen(false)}
            className="fixed inset-0 z-50 bg-black/70 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0"
          />
          <Dialog.Popup className="fixed top-[6vh] left-1/2 z-50 flex max-h-[calc(94vh-19rem)] w-[min(56rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-2xl transition duration-200 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0">
            <div className="flex shrink-0 items-center gap-2 border-b py-2 pr-2 pl-4">
              <Dialog.Title className="font-heading text-base font-medium">{visual?.title}</Dialog.Title>
              {visuals.length > 1 && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground tabular-nums">
                  <Button variant="ghost" size="icon-sm" aria-label="Previous" disabled={shown === 0} onClick={() => setShown(shown - 1)}>
                    <ChevronLeft />
                  </Button>
                  {shown + 1} of {visuals.length}
                  <Button variant="ghost" size="icon-sm" aria-label="Next" disabled={shown === visuals.length - 1} onClick={() => setShown(shown + 1)}>
                    <ChevronRight />
                  </Button>
                </div>
              )}
              <Dialog.Close render={<Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Close" />}>
                <X />
              </Dialog.Close>
            </div>
            <div className="min-h-0 overflow-auto px-4 py-3 text-sm">{visual && <Markdown>{visual.markdown}</Markdown>}</div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      {createPortal(
        <section
          aria-label="Voice chat"
          data-voice-state={state}
          className={
            float
              ? "app-drag-region flex min-h-dvh flex-col items-center justify-center p-3"
              : "pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center px-4 duration-200 animate-in fade-in slide-in-from-bottom-4"
          }
        >
          <button
            type="button"
            aria-label={ORB_ACTION[state]}
            title={ORB_ACTION[state]}
            disabled={state === "starting" || state === "failed"}
            onClick={() => engineRef.current?.tap()}
            className="pointer-events-auto relative -mb-3 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            <VoiceOrb state={state} level={level} />
            <span className="absolute inset-0 grid place-items-center">
              {state === "speaking" ? (
                <Square className="size-5 fill-current text-highlight-foreground" aria-hidden="true" />
              ) : (
                <Mic className="size-6 text-primary-foreground" aria-hidden="true" />
              )}
            </span>
          </button>
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border bg-popover py-1 pr-1 pl-4 text-sm text-popover-foreground shadow-lg">
            <div className="min-w-0">
              <p className="font-medium" role="status">
                {LABEL[state]}
              </p>
            </div>
            {visual && !visualOpen && (
              <Button variant="outline" size="sm" onClick={() => setVisualOpen(true)}>
                <Eye data-icon="inline-start" aria-hidden="true" /> {visual.title}
              </Button>
            )}
            {!float && canFloat() && (
              <Button variant="ghost" size="icon-sm" aria-label="Float on top of other windows" title="Float on top of other windows" onClick={() => void popOut()}>
                <PictureInPicture2 />
              </Button>
            )}
            {canPause && (
              <Button variant="ghost" size="icon-sm" aria-label={state === "paused" ? "Resume listening" : "Pause listening"} onClick={() => engineRef.current?.togglePause()}>
                {state === "paused" ? <Play /> : <Pause />}
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" aria-label="End voice chat" onClick={onClose}>
              <X />
            </Button>
          </div>
          {(heard || caption) && (
            <div className="pointer-events-auto mt-2 flex w-full max-w-2xl flex-col gap-1.5 rounded-xl bg-black/80 px-4 py-2.5 text-center text-base text-balance text-white shadow-lg">
              {heard && (
                <p className={caption ? "text-sm text-white/70" : undefined}>
                  <span className="font-medium">You:</span> {tail(heard)}
                </p>
              )}
              {caption && <p>{caption}</p>}
            </div>
          )}
          {float && visualOpen && visual && (
            <div className="mt-2 w-full overflow-auto rounded-xl border bg-popover px-3 py-2 text-sm text-popover-foreground">
              <Markdown>{visual.markdown}</Markdown>
            </div>
          )}
        </section>,
        float?.document.body ?? document.body
      )}
    </>
  );
}
