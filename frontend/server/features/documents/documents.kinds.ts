/**
 * Which kind of document a repo markdown file is, from its path.
 * The first matching rule wins. `null` = not imported.
 */

export const KINDS = {
  lesson: "Daily lessons",
  story: "System design stories",
  "system-design": "System design",
  "dsa-plan": "DSA plan",
  plan: "Plan & review queue",
  program: "Program rules",
  "team-meeting": "Team meetings",
  team: "Team records",
  research: "Research",
  lld: "LLD / machine coding",
  "job-search": "Job search",
  self: "Self study",
  note: "Notes",
} as const;

export type Kind = keyof typeof KINDS;

/** Folders the sync reads. */
export const SOURCE_ROOTS = ["interviews", "lld"];

/** Stored as tables already (trackers, learnings, plans, review queue); today.md is a copy of a lesson. */
const SKIP = new Set([
  "interviews/dsa/progress-tracker.md",
  "interviews/dsa/learnings.md",
  "interviews/plan/review-queue.md",
  "interviews/system-design/daily-stories.md", // the log: its rows are the Story columns
  // LLD / HLD plans and tracker: now DesignProblem / DesignSession / DesignLearning rows
  "lld/progress-tracker.md",
  "interviews/system-design/lld/backend-builds.md",
  "interviews/system-design/lld/frontend-builds.md",
  "interviews/system-design/hld/backend-systems.md",
  "interviews/system-design/hld/frontend-system-design.md",
  "interviews/system-design/schedule.md",
]);

const RULES: [RegExp, Kind][] = [
  [/^interviews\/days\/\d{4}-\d{2}-\d{2}-lesson\.md$/, "lesson"],
  [/^interviews\/system-design\/stories\//, "story"],
  [/^interviews\/system-design\/lld\//, "lld"], // LLD guides belong with LLD
  [/^interviews\/system-design\//, "system-design"],
  [/^interviews\/dsa\//, "dsa-plan"],
  [/^interviews\/plan\//, "plan"],
  [/^interviews\/program\//, "program"],
  [/^interviews\/team\/meetings\//, "team-meeting"],
  [/^interviews\/team\//, "team"],
  [/^interviews\/research\//, "research"],
  [/^interviews\/self\//, "self"],
  [/^lld\//, "lld"],
  [/^job-search\//, "job-search"],
  [/^interviews\//, "note"],
];

export function classify(sourcePath: string): Kind | null {
  if (SKIP.has(sourcePath) || !sourcePath.endsWith(".md")) return null;
  if (sourcePath.startsWith("interviews/system-design/stories/")) return null; // stories are written through /stories
  if (sourcePath.startsWith("interviews/days/")) return null; // lessons are written through PUT /documents/lessons/<date>
  if (sourcePath.startsWith("interviews/team/")) return null; // team records are written through /team
  if (sourcePath.startsWith("interviews/exports/")) return null; // old generated copies (removed 2026-10-29): never documents
  if (/^(interviews\/(program|plan|system-design|research|dsa|self)|job-search)\//.test(sourcePath)) return null; // written through /program (versioned)
  return RULES.find(([re]) => re.test(sourcePath))?.[1] ?? null;
}

/** The date in a file name like 2026-10-28-lesson.md or meetings/2026-10-28.md. */
export function dateFromPath(sourcePath: string): string | null {
  return sourcePath.split("/").pop()?.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? null;
}

/** First plain paragraph (not a heading, quote, list, table or code), cut to ~200 chars. */
export function summaryFrom(markdown: string): string | null {
  for (const block of markdown.replace(/```[\s\S]*?```/g, "").split(/\n\s*\n/)) {
    const t = block.trim();
    if (!t || /^(#|>|\||-|\*|\d+\.|<|---)/.test(t)) continue;
    const plain = t
      .replace(/\[(.+?)\]\(.+?\)/g, "$1")
      .replace(/[*_`]/g, "")
      .replace(/\s+/g, " ");
    return plain.length > 200 ? `${plain.slice(0, 197)}…` : plain;
  }
  return null;
}

/** First "# " heading without markdown, else the file name. */
export function titleFrom(markdown: string, sourcePath: string): string {
  const h1 = markdown.match(/^# (.+)$/m)?.[1];
  if (h1) return h1.replace(/[*_`]/g, "").replace(/\[(.+?)\]\(.+?\)/g, "$1").trim();
  return (sourcePath.split("/").pop() ?? sourcePath).replace(/\.md$/, "").replace(/[-_]/g, " ");
}
