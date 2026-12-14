import type { DesignKind, DocumentRow } from "@/api/types";

/** Pure helpers behind the Sessions and Guides screens (frontend/components/design-pages.tsx). */

/** The body under a "## Title" (or "### Title") heading, up to the next heading of that level or higher. */
export function section(md: string, level: 2 | 3, startsWith: string): string | null {
  const lines = md.split("\n");
  const hashes = "#".repeat(level);
  const start = lines.findIndex((l) => l.startsWith(`${hashes} ${startsWith}`));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => {
    if (i <= start) return false;
    const m = l.match(/^(#{1,3}) /);
    return !!m && m[1]!.length <= level;
  });
  return lines
    .slice(start + 1, end < 0 ? undefined : end)
    .join("\n")
    .trim();
}

/** The LLD task brief from a project README: the question, what the module asks for, and when it's done. */
export function briefFromReadme(readme: string, task: string) {
  const question = section(readme, 2, "The question")
    ?.split("\n")
    .filter((l) => !/^- Source:/.test(l))
    .join("\n");
  const moduleNo = task.match(/Module (\d+)/i)?.[1];
  const records = section(readme, 2, "Module records") ?? "";
  const moduleRecord = (moduleNo && section(records, 3, `Module ${moduleNo}:`)) || null;
  const asked = moduleRecord?.match(/^- \*\*What was asked:\*\*\s*(.+)$/m)?.[1] ?? null;
  const [want, doneWhen] = asked ? asked.split(/\s*Done when\s*/i) : [null, null];
  return {
    question: question || null,
    want: want?.trim() || null,
    doneWhen: doneWhen?.trim().replace(/^:\s*/, "") || null,
  };
}

export type Guide = DocumentRow & { planNumber: number | null; about: boolean };

const rel = (d: DocumentRow) => d.sourcePath?.replace(/^interviews\/system-design\//, "") ?? "";

/**
 * One round's guides out of all system design documents: files under system-design/{hld,fsd}/,
 * plus the shared ones at the top of system-design/. LLD keeps all of its own.
 */
export function guidesForKind(kind: DesignKind, docs: DocumentRow[]): DocumentRow[] {
  return kind === "lld" ? docs : docs.filter((d) => rel(d).startsWith(`${kind}/`) || !rel(d).includes("/"));
}

/** "About the round" guides: shared top-level files and each round's README. */
export const isAboutGuide = (kind: DesignKind, d: DocumentRow) =>
  kind !== "lld" && (!rel(d).includes("/") || rel(d).endsWith("/README.md"));

/** A guide that opens with "Plan #N" walks through that plan system. */
export const planNumberOf = (head: string): number | null => {
  const m = head.match(/Plan #(\d+)/)?.[1];
  return m ? Number(m) : null;
};

/** Splits guides for the Guides screen: walkthroughs by plan number, concepts, and about-the-round. */
export function groupGuides(guides: Guide[]) {
  return {
    walkthroughs: guides.filter((g) => g.planNumber !== null).sort((a, b) => a.planNumber! - b.planNumber!),
    concepts: guides.filter((g) => g.planNumber === null && !g.about),
    about: guides.filter((g) => g.about),
  };
}
