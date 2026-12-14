import type { DesignProblem, DesignSession, Grade, TeamDecision } from "@/api/types";

/** Badge colours, the same meaning as the web dashboard's StatusBadge tones. */
export type Tone = "success" | "warning" | "danger" | "neutral";

export const levelTone = (level: string): Tone => (level === "Easy" ? "success" : level === "Medium" ? "warning" : "danger");

/** Verdicts from trial logs: "Accepted, Interview-Ready" vs "Wrong Answer" etc. */
export const verdictTone = (verdict: string): Tone =>
  /interview-ready/i.test(verdict) ? "success" : /^accepted/i.test(verdict) ? "warning" : verdict ? "danger" : "neutral";

export const gradeTone: Record<Grade, Tone> = { correct: "success", partial: "warning", missed: "danger" };
export const gradeLabel: Record<Grade, string> = { correct: "Correct", partial: "Partly right", missed: "Missed" };

export const designStatus: Record<DesignProblem["status"], { tone: Tone; label: string }> = {
  todo: { tone: "neutral", label: "To do" },
  "in-progress": { tone: "warning", label: "In progress" },
  practised: { tone: "success", label: "Practised" },
  "interview-ready": { tone: "success", label: "Interview-ready" },
};

export const sessionVerdict: Record<DesignSession["verdict"], { tone: Tone; label: string }> = {
  "interview-ready": { tone: "success", label: "Interview-ready" },
  "works-but": { tone: "warning", label: "Works, but…" },
  wrong: { tone: "danger", label: "Incomplete" },
  pending: { tone: "neutral", label: "Pending" },
  skipped: { tone: "neutral", label: "Not attempted" },
};

export const decisionTone: Record<TeamDecision["state"], Tone> = {
  active: "warning",
  unclear: "warning",
  kept: "success",
  reverted: "danger",
  vetoed: "neutral",
  closed: "neutral",
};

/** "Two Sum *(warm-up)*" → "Two Sum" */
export const shortTitle = (t: string) => t.replace(/\s*\*\(.+\)\*$/, "");
