"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Ear, EarOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ASSISTANT_NAME } from "@/lib/voice/lara";
import { WakeListener, type WakeState } from "@/lib/voice/wake";

const KEY = "prep.voice.wake";
const listeners = new Set<() => void>();
let memory = "on"; // used when localStorage isn't available
const setting = {
  get: () => {
    try {
      return localStorage.getItem(KEY) ?? "on";
    } catch {
      return memory;
    }
  },
  set: (v: "on" | "off") => {
    memory = v;
    try {
      localStorage.setItem(KEY, v);
    } catch {
      // private window: it holds until the page is closed
    }
    listeners.forEach((l) => l());
  },
  subscribe: (l: () => void) => {
    listeners.add(l);
    window.addEventListener("storage", l);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", l);
    };
  },
};

/**
 * The header's "Hey Lara" switch, and the listening behind it. The microphone is only open while
 * the switch is on and no voice chat or reply is running (`paused`). It also listens while the
 * dashboard is in the background; with several dashboard tabs open, only one of them does.
 */
export function WakeWord({ paused, onWake }: { paused: boolean; onWake: (question: string) => void }) {
  const on = useSyncExternalStore(setting.subscribe, setting.get, () => "off") === "on";
  const [leader, setLeader] = useState(false);
  const [heard, setHeard] = useState("");
  const [state, setState] = useState<WakeState>("off");
  const latest = useRef(onWake);
  useEffect(() => {
    latest.current = onWake;
  });

  useEffect(() => {
    if (!on) return;
    const ctl = new AbortController();
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    navigator.locks
      .request("prep-voice-wake", { signal: ctl.signal }, () => {
        if (ctl.signal.aborted) return;
        setLeader(true);
        return held;
      })
      .catch(() => {}); // turned off while another tab was listening
    return () => {
      ctl.abort();
      release();
      setLeader(false);
    };
  }, [on]);

  const active = on && leader && !paused;
  useEffect(() => {
    if (!active) return;
    const listener = new WakeListener((q) => latest.current(q), setState, setHeard);
    void listener.start();
    return () => {
      listener.close();
      setState("off");
    };
  }, [active]);

  const phrase = `“Hey ${ASSISTANT_NAME}”`;
  const label = !on
    ? `${phrase} is off. Turn it on`
    : paused
      ? `${phrase} works again when this chat is done. Turn it off`
      : state === "blocked"
        ? `${phrase} can't use the microphone. Allow it for this page, then turn this off and on`
        : state === "listening"
          ? `Say ${phrase} to talk.${heard ? ` Last heard: “${heard.slice(0, 60)}”.` : ""} Turn it off`
          : !leader
            ? `${phrase} is listening in another dashboard tab. Turn it off`
            : `${phrase} is on but not listening yet: click anywhere on the page. Turn it off`;
  return (
    <Button variant="ghost" size="icon-sm" aria-label={label} title={label} onClick={() => setting.set(on ? "off" : "on")}>
      {on && state !== "blocked" ? (
        <Ear className={state === "listening" ? "text-success" : undefined} aria-hidden="true" />
      ) : (
        <EarOff className="text-muted-foreground" aria-hidden="true" />
      )}
    </Button>
  );
}
