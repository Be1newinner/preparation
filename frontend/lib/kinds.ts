/** Display names for document kinds (backend: documents.kinds.ts) and where each one is listed. */
export const KIND_LABELS: Record<string, string> = {
  lesson: "Daily lessons",
  story: "SD stories",
  "system-design": "System design",
  "dsa-plan": "DSA plan",
  plan: "12-week plan",
  program: "Program rules",
  "team-meeting": "Team meetings",
  team: "Team records",
  research: "Research",
  lld: "LLD / machine coding",
  "job-search": "Job search",
  self: "Self study",
  note: "Notes",
};

export const kindHref = (kind: string) =>
  kind === "lesson" ? "/lessons" : kind === "team" || kind === "team-meeting" ? "/team" : `/library/${kind}`;
