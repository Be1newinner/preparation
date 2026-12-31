import type { DsaAttempt, DsaProblem as DsaProblemFull } from "@server/generated/prisma/client";

type DsaProblem = Omit<DsaProblemFull, "solutionMd">;
import { getStats, listLearnings, listWeeks, planOrder } from "./dsa.service";
import { prisma } from "@server/lib/db";

/**
 * Markdown views in the same shape as the old progress-tracker.md / learnings.md,
 * so skills that read markdown (daily-lesson, team-lead, agents) keep working.
 */

const RULES = `> **Rules & Gates:**
> 1. Solve in JavaScript / TypeScript.
> 2. Strict 30-minute timebox per problem.
> 3. Re-solve after 7 days from blank without notes (crucial for retention).
> 4. Goal: Name pattern and write clean solution in < 20 minutes.`;

const LADDER = `> **Re-solve ladder** (research P2, applied 2026-10-12): first re-solve at +7 days. Cold and < 20 min → next at **+21**, then **+45**, then **Retired**. Hint, > 20 min or a bug → again in **+3 days** (same step). Write the result in *Solved Cold?* and set *Next due*. \`—\` = not re-solved yet (use Re-solve Due). Got-It-Cold = Y Easies are recall cards in the [review queue](../plan/review-queue.md) instead. **Order (student rule, 2026-10-18):** among due rows, the fewest re-solve attempts go first (never re-solved → once → twice…), then the oldest due. A failed re-solve waits behind every due row with fewer attempts.`;

const dash = (s: string | null | undefined) => (s && s.trim() ? s : "—");

function titleCell(p: DsaProblem): string {
  // Keep a trailing "*(extra warm-up …)*" outside the link, as the tracker had it
  const m = p.title.match(/^(.*?)\s*(\*\(.+\)\*)$/);
  const [name, extra] = m ? [m[1], ` ${m[2]}`] : [p.title, ""];
  return p.url ? `[${name}](${p.url})${extra}` : `${name}${extra}`;
}

function coldCell(p: DsaProblem): string {
  if (p.gotItCold === null) return "—";
  const yn = p.gotItCold ? "Y" : "N";
  return p.gotItColdNote ? `${yn} (${p.gotItColdNote})` : yn;
}

function attemptMd(a: DsaAttempt): string {
  const label = a.n === 0 ? a.name : `Trial ${a.n} — ${a.name}`;
  const lines = [`${a.n}. **${label}${a.verdict ? ` [Verdict: ${a.verdict}]` : ""}**${a.note ? ` ${a.note}` : ""}`];
  if (a.issue) lines.push(`   - *Issue/Failure Mode:* ${a.issue}`);
  if (a.why) lines.push(`   - *Why I made it (inferred):* ${a.why}`);
  if (a.fix) lines.push(`   - *How I overcame it:* ${a.fix}`);
  if (a.bodyMd) lines.push(...a.bodyMd.split("\n").map((l) => (l ? `   ${l}` : l)));
  return lines.join("\n");
}

export async function trackerMarkdown(): Promise<string> {
  const [stats, weeks] = await Promise.all([getStats(), listWeeks()]);
  const problems = await prisma.dsaProblem.findMany({
    include: { attempts: { orderBy: { n: "asc" } } },
  });
  problems.sort(planOrder);
  const out: string[] = ["# DSA Progress Tracker", "", RULES, "", "---", "", "## Overall Summary", ""];

  out.push(`- **Total Plan Target:** ${stats.planTotal} problems (12 weeks)`);
  out.push(`- **Current Solved:** ${stats.solved} / ${stats.planTotal}`);
  for (const w of stats.weeks) {
    out.push(`- **Week ${w.week} Progress:** ${w.cleared} / ${w.total} (${w.title})`);
    for (const d of w.days) {
      const lcs = d.clearedLc.filter(Boolean).map((n) => `LC ${n}`).join(", ");
      const next = d.next ? ` Next: ${d.next.lcNumber ? `LC ${d.next.lcNumber}` : d.next.title}.` : "";
      out.push(`  - Day ${d.day}: ${d.cleared} / ${d.total} Cleared${lcs ? ` (${lcs})` : ""}.${next}`);
    }
  }
  if (stats.upNext) {
    out.push(`- **Up Next:** ${stats.upNext.lcNumber ? `LC ${stats.upNext.lcNumber} ` : ""}${stats.upNext.title}`);
  }

  for (const w of weeks) {
    out.push("", "---", "", `## Week ${w.week}: ${w.title} (${w.problems.filter((p) => p.slot !== "W").length} Problems)`, "");
    out.push("| # | LC # | Problem Name | Level | Pattern | Status | Date Solved | Got-It-Cold | Re-solve Due | Expected min | Time taken (min) | Key Takeaway |");
    out.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
    let day = 0;
    for (const p of w.problems) {
      if (p.day !== day) {
        day = p.day;
        out.push(`| **Day ${day}** |`);
      }
      const status = p.status === "Cleared" ? "**Cleared**" : `*${p.status}*`;
      out.push(
        `| ${p.slot} | ${p.lcNumber ?? "—"} | ${titleCell(p)} | ${p.level} | ${p.pattern} | ${status} | ` +
          `${dash(p.dateSolved)} | ${coldCell(p)} | ${dash(p.resolveDue)} | ${p.expectedMinutes} | ${p.timeTakenMinutes ?? "—"} | ${p.keyTakeaway} |`
      );
    }
  }

  out.push("", "---", "", "## Detailed Problem Retrospectives & Trial Logs");
  for (const p of problems.filter((p) => p.retroMd || p.attempts.length)) {
    out.push("", `### LeetCode ${p.lcNumber}: ${p.title}`);
    if (p.retroMd) out.push(p.retroMd);
    let session: string | null | undefined;
    for (const a of p.attempts) {
      if (a.session !== session) {
        session = a.session;
        out.push("", session ? `#### ${session}` : "#### Trial Breakdown & Issues Encountered:");
      }
      out.push(attemptMd(a));
    }
  }

  out.push("", "---", "", "## 7-Day Re-solve Retention Log", "", LADDER, "");
  out.push("| LC # | Problem Name | Solved Date | Re-solve Due | Solved Cold? (<20 min) | Next due | Mistakes / Notes on Re-solve |");
  out.push("|---|---|---|---|---|---|---|");
  for (const p of problems.filter((p) => p.status === "Cleared" && p.lcNumber)) {
    const next = p.recallCard ? `Recall card (${p.recallCard})` : dash(p.nextDue);
    out.push(
      `| ${p.lcNumber} | ${p.title} | ${dash(p.dateSolved)} | ${dash(p.resolveDue)} | ${dash(p.solvedCold)} | ` +
        `${next} | ${p.retentionNotes ?? ""} |`
    );
  }
  return out.join("\n") + "\n";
}

export async function learningsMarkdown(): Promise<string> {
  const learnings = await listLearnings();
  const out = [
    "# DSA Core Learnings & Conceptual Notes",
    "",
    "> Permanent architectural notes, interview insights, and mental models from daily problem-solving.",
  ];
  for (const l of learnings) {
    out.push("", "---", "", `## ${l.number}. ${l.title}`, "", l.bodyMd);
  }
  return out.join("\n") + "\n";
}
