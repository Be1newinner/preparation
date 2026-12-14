import type { Scheduler } from "@/api/types";
import type { Tone } from "@/lib/tones";

/** A timer's health, as the web scheduler page shows it. */
export function statusOf(s: Scheduler): { tone: Tone; label: string } {
  if (s.running) return { tone: "warning", label: "running" };
  if (!s.enabled || s.state !== "active") return { tone: "danger", label: s.enabled ? s.state : "disabled" };
  if (s.lastResult && s.lastResult !== "success") return { tone: "danger", label: `last run: ${s.lastResult}` };
  return { tone: "success", label: "active" };
}

export const trackTone = (over: boolean | null): Tone => (over === true ? "success" : over === false ? "warning" : "neutral");
export const trackLabel = (over: boolean | null) => (over === true ? "over: moves on" : over === false ? "open: carried" : "not started");
export const GATE_LABEL: Record<string, string> = { HLD: "HLD (backend)", SD: "Frontend SD" };

/** The soonest next run of all timers (ISO strings sort by time). */
export const soonest = (schedulers: Scheduler[]) =>
  schedulers
    .map((s) => s.nextRun)
    .filter((x): x is string => x !== null)
    .sort()[0] ?? null;
