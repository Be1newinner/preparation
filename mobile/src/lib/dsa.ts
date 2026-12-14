import type { DsaAttempt, DsaProblem } from "@/api/types";

/** The app route of a DSA problem: by LeetCode number, else by id. */
export const problemHref = (p: Pick<DsaProblem, "lcNumber" | "id">) =>
  `/dsa/${encodeURIComponent(String(p.lcNumber ?? p.id))}` as const;

/** Groups trials by session: the first solve, then each re-solve. */
export function bySession(attempts: DsaAttempt[]) {
  const groups: { session: string | null; attempts: DsaAttempt[] }[] = [];
  for (const a of attempts) {
    const last = groups[groups.length - 1];
    if (last && last.session === a.session) last.attempts.push(a);
    else groups.push({ session: a.session, attempts: [a] });
  }
  return groups;
}

/** A trial's issue, cause and fix as markdown bullets, then its notes. */
export const attemptMarkdown = (a: DsaAttempt) =>
  [
    a.issue && `- *Issue/Failure Mode:* ${a.issue}`,
    a.why && `- *Why I made it (inferred):* ${a.why}`,
    a.fix && `- *How I overcame it:* ${a.fix}`,
    a.bodyMd,
  ]
    .filter(Boolean)
    .join("\n");
