"use client";

import { useCallback, useEffect, useState } from "react";

/** How a recall attempt went, rated by the student after comparing with the guide. */
export type Rating = "got" | "partly" | "missed";

export interface WalkthroughProgress {
  /** section key or "step:<n>" / "dive:<letter>" → rating */
  ratings: Record<string, Rating>;
  /** What the student wrote before revealing, by the same keys */
  answers: Record<string, string>;
  /** Mock-interview clock: ms already run, plus when the current run started (null = paused) */
  timer: { elapsedMs: number; startedAt: number | null };
}

const EMPTY: WalkthroughProgress = { ratings: {}, answers: {}, timer: { elapsedMs: 0, startedAt: null } };

const keyFor = (docId: string) => `walkthrough:${docId}`;

function read(docId: string): WalkthroughProgress {
  try {
    const raw = localStorage.getItem(keyFor(docId));
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<WalkthroughProgress>;
    return { ...EMPTY, ...parsed, timer: { ...EMPTY.timer, ...parsed.timer } };
  } catch {
    return EMPTY;
  }
}

/**
 * Practice state for one guide, kept in this browser only (a per-viewer convenience: the
 * tracked results stay in the prep app's database through the HLD/SD check).
 */
export function useWalkthroughProgress(docId: string) {
  const [progress, setProgress] = useState<WalkthroughProgress>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // Storage is only readable after mount; read it once per guide
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProgress(read(docId));
    setLoaded(true);
  }, [docId]);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(keyFor(docId), JSON.stringify(progress));
    } catch {
      // storage blocked: progress lasts until reload
    }
  }, [docId, loaded, progress]);

  const rate = useCallback(
    (key: string, rating: Rating) => setProgress((p) => ({ ...p, ratings: { ...p.ratings, [key]: rating } })),
    []
  );
  const setAnswer = useCallback(
    (key: string, text: string) => setProgress((p) => ({ ...p, answers: { ...p.answers, [key]: text } })),
    []
  );
  const timer = {
    start: () => setProgress((p) => (p.timer.startedAt ? p : { ...p, timer: { ...p.timer, startedAt: Date.now() } })),
    pause: () =>
      setProgress((p) =>
        p.timer.startedAt
          ? { ...p, timer: { elapsedMs: p.timer.elapsedMs + Date.now() - p.timer.startedAt, startedAt: null } }
          : p
      ),
    reset: () => setProgress((p) => ({ ...p, timer: { elapsedMs: 0, startedAt: null } })),
  };
  const resetAll = useCallback(() => setProgress(EMPTY), []);

  return { progress, loaded, rate, setAnswer, timer, resetAll };
}

/** Elapsed mock-interview time in ms at `now`. */
export const elapsedAt = (t: WalkthroughProgress["timer"], now: number) =>
  t.elapsedMs + (t.startedAt ? now - t.startedAt : 0);
