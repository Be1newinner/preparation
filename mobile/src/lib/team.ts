import type { TeamDecision, TeamInboxItem } from "@/api/types";

/** Decisions with a veto waiting for tonight's meeting ("VETO D12" in a message not yet handled). */
export function vetoPending(inbox: TeamInboxItem[]): Set<number> {
  return new Set(
    inbox.filter((i) => !i.handledAt).flatMap((i) => [...i.text.matchAll(/VETO D(\d+)/gi)].map((m) => Number(m[1]))),
  );
}

/** Decisions under test (newest first) and the rest. */
export function splitDecisions(decisions: TeamDecision[]) {
  const active = decisions.filter((d) => d.state === "active" || d.state === "unclear").reverse();
  const past = decisions.filter((d) => d.state !== "active" && d.state !== "unclear").reverse();
  return { active, past };
}
