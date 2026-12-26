/**
 * Parses a 45-minute system design walkthrough (HLD and frontend SD guides, kind "system-design")
 * into the parts the interactive guide needs. Every walkthrough follows the same outline:
 *
 *   ## 1. Requirements (5 min) · ## 2. Estimations (3 min) · ## 3. Core entities (2 min)
 *   ## 4. API design (5 min) · ## 5. High-level design (10–15 min)
 *   ## 5b. Build the HLD step by step   → **Step N: title.** … *Breaks:* … , "Every box / piece" table
 *   ## 6. Deep dives (10–15 min, pick 3) → **A. title** blocks
 *   ## 7. Wrap-up (3 min)
 *
 * Pure functions only (no React), so the server parses once and the client gets plain data.
 */

export interface WalkthroughSection {
  /** "1", "2", "5b" … */
  key: string;
  /** "Requirements", without the number and timing */
  title: string;
  /** The raw heading text after "## " */
  heading: string;
  /** Interview minutes for this part (midpoint of a range); 0 when it has no time of its own */
  minutes: number;
  /** The time as written: "5", "10–15", or "" */
  timeLabel: string;
  /** The section body (markdown, heading removed) */
  md: string;
}

export interface Table {
  headers: string[];
  rows: string[][];
}

export interface BuildStep {
  n: number;
  title: string;
  /** Step text with its mermaid block and *Breaks:* line taken out */
  md: string;
  mermaid: string | null;
  breaks: string | null;
}

export interface DeepDive {
  letter: string;
  title: string;
  md: string;
}

export interface Walkthrough {
  title: string;
  /** Text between the title and the first section */
  intro: string;
  sections: WalkthroughSection[];
  estimation: { table: Table | null; linesToSay: string | null } | null;
  build: {
    intro: string;
    steps: BuildStep[];
    /** "Every box and the problem it solves" (HLD) / "Every piece …" (frontend) */
    parts: { name: string; problem: string }[];
    selfCheck: string | null;
  } | null;
  /** The first diagram of section 5: the finished design */
  finalDiagram: string | null;
  deepDives: { intro: string; items: DeepDive[] } | null;
}

const SECTION_HEADING = /^## (\d+[a-z]?)\.\s+(.+)$/gm;

/** True when a document looks like a 45-minute walkthrough this parser understands. */
export function isWalkthrough(title: string, content: string): boolean {
  return /walkthrough/i.test(title) && /^## 1\.\s/m.test(content) && /^## 5b\.\s/m.test(content);
}

/** "(10–15 min, pick 3)" → 12.5; "(5 min)" → 5; no timing → 0 */
export function minutesOf(heading: string): number {
  const m = heading.match(/\((\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?\s*min/);
  if (!m) return 0;
  const lo = Number(m[1]);
  const hi = m[2] ? Number(m[2]) : lo;
  return (lo + hi) / 2;
}

/** "Estimations (3 min)" → "Estimations"; "Build the HLD step by step (how to …)" → "Build the HLD step by step" */
function plainTitle(heading: string): string {
  return heading.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

export function parseSections(content: string): { title: string; intro: string; sections: WalkthroughSection[] } {
  const title = content.match(/^# (.+)$/m)?.[1]?.trim() ?? "";
  const heads = [...content.matchAll(SECTION_HEADING)];
  const firstAt = heads[0]?.index ?? content.length;
  const intro = content
    .slice(0, firstAt)
    .replace(/^# .+$/m, "")
    .trim();
  const sections = heads.map((h, i) => {
    const bodyStart = h.index! + h[0].length;
    const bodyEnd = heads[i + 1]?.index ?? content.length;
    return {
      key: h[1],
      title: plainTitle(h[2]),
      heading: h[2].trim(),
      minutes: minutesOf(h[2]),
      timeLabel: h[2].match(/\((\d+(?:\s*[–-]\s*\d+)?)\s*min/)?.[1]?.replace(/\s*[–-]\s*/, "–") ?? "",
      md: content.slice(bodyStart, bodyEnd).trim(),
    };
  });
  return { title, intro, sections };
}

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

/** The first GitHub-style table in `md` (after `fromIndex`), or null. */
export function firstTable(md: string, fromIndex = 0): Table | null {
  const lines = md.slice(fromIndex).split("\n");
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].trim().startsWith("|") && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const headers = splitRow(lines[i]);
      const rows: string[][] = [];
      for (let j = i + 2; j < lines.length && lines[j].trim().startsWith("|"); j++) rows.push(splitRow(lines[j]));
      return { headers, rows };
    }
  }
  return null;
}

const MERMAID_BLOCK = /```mermaid\n([\s\S]*?)```/;

export function firstMermaid(md: string): string | null {
  return md.match(MERMAID_BLOCK)?.[1]?.trim() ?? null;
}

/** "**Lines to say:** …" / "**Self-check:** …" → the text after the label, to the end of its paragraph */
function labelled(md: string, label: string): string | null {
  const m = md.match(new RegExp(`\\*\\*${label}:?\\*\\*:?\\s*([\\s\\S]*?)(?:\\n\\s*\\n|$)`));
  return m ? m[1].trim() : null;
}

export function parseBuild(md: string): Walkthrough["build"] {
  const stepRe = /^\*\*Step (\d+):\s*(.+?)\*\*\s*/gm;
  const heads = [...md.matchAll(stepRe)];
  if (heads.length === 0) return null;
  const partsAt = md.search(/^\*\*Every (?:box|piece|part|layer|component)[^\n]*\*\*/im);
  const stepsEnd = partsAt >= 0 ? partsAt : md.length;

  const steps: BuildStep[] = heads.map((h, i) => {
    const start = h.index! + h[0].length;
    const end = Math.min(heads[i + 1]?.index ?? stepsEnd, stepsEnd);
    let body = md.slice(start, end);
    const mermaid = firstMermaid(body);
    body = body.replace(MERMAID_BLOCK, "");
    const breaksMatch = body.match(/\*Breaks:\*\s*([\s\S]*?)(?:\n\s*\n|$)/);
    const breaks = breaksMatch ? breaksMatch[1].trim() : null;
    if (breaksMatch) body = body.replace(breaksMatch[0], "\n");
    return {
      n: Number(h[1]),
      title: h[2].replace(/\.\s*$/, "").trim(),
      md: body.trim(),
      mermaid,
      breaks,
    };
  });

  const table = partsAt >= 0 ? firstTable(md, partsAt) : null;
  return {
    intro: md.slice(0, heads[0].index).trim(),
    steps,
    parts: (table?.rows ?? []).filter((r) => r.length >= 2).map((r) => ({ name: r[0], problem: r[1] })),
    selfCheck: labelled(md, "Self-check"),
  };
}

export function parseDeepDives(md: string): Walkthrough["deepDives"] {
  const heads = [...md.matchAll(/^\*\*([A-Z])\.\s+(.+?)\*\*\s*/gm)];
  if (heads.length === 0) return null;
  return {
    intro: md.slice(0, heads[0].index).trim(),
    items: heads.map((h, i) => ({
      letter: h[1],
      title: h[2].replace(/\.\s*$/, "").trim(),
      md: md.slice(h.index! + h[0].length, heads[i + 1]?.index ?? md.length).trim(),
    })),
  };
}

export function parseWalkthrough(content: string): Walkthrough {
  const { title, intro, sections } = parseSections(content);
  const byKey = (k: string) => sections.find((s) => s.key === k);
  const est = byKey("2");
  const hld = byKey("5");
  const build = byKey("5b");
  const deep = byKey("6");
  return {
    title,
    intro,
    sections,
    estimation: est ? { table: firstTable(est.md), linesToSay: labelled(est.md, "Lines to say") } : null,
    build: build ? parseBuild(build.md) : null,
    finalDiagram: hld ? firstMermaid(hld.md) : null,
    deepDives: deep ? parseDeepDives(deep.md) : null,
  };
}

// ─── Diagram: which step introduces which box ─────────────────────────────────

export interface DiagramNode {
  id: string;
  /** First line of the label, e.g. "Redirect Svc" from "Redirect Svc<br/>stateless" */
  name: string;
  /** Whole label as plain text */
  label: string;
}

/** Node ids and labels from flowchart source: `A["label"]`, `DB[("label")]`, `B{"label"}` … */
export function diagramNodes(source: string): DiagramNode[] {
  const out = new Map<string, DiagramNode>();
  const re = /\b([A-Za-z][\w]*)\s*(?:\[\[|\[\(|\(\(|\(\[|\[\/|\[\\|\{\{|\[|\(|\{|>)\s*"([^"]*)"/g;
  for (const m of source.matchAll(re)) {
    if (out.has(m[1])) continue;
    const parts = m[2].split(/<br\s*\/?>/i).map((p) => p.replace(/<[^>]+>/g, "").trim());
    out.set(m[1], { id: m[1], name: parts[0], label: parts.join(" · ") });
  }
  return [...out.values()];
}

const STOP = new Set([
  "the", "and", "for", "with", "per", "via", "svc", "service", "services", "server", "servers",
  "api", "app", "client", "layer", "store", "data", "node", "nodes", "job", "jobs", "worker", "workers",
  "optional", "stateless", "read", "write", "path", "edge", "main", "new", "old", "one", "all",
]);

const normal = (s: string) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>/g, " ")
    .replace(/[`*_"'()[\]{}:,.;!?/\\|+=<>-]+/g, " ")
    .replace(/\bx\s*n\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const wordsOf = (s: string) => normal(s).split(" ").filter((w) => w.length >= 3 && !STOP.has(w));

const ENTRY = /^(client|clients|browser|user|users|mobile|web|ui|app shell|page|tab|driver app|rider app|customer)\b/i;

/**
 * For each diagram node, the index of the first build step whose text mentions it: the node's
 * full name, its technology ("Kafka" in "Kafka: clicks"), or a word only this node uses (so "Redis" maps to the cache, but a
 * generic word like "service" maps to nothing). Step 0 ("the numbers") never adds a box.
 * Entry points (Client, Browser…) start on the first drawing step; any other node no step
 * mentions appears on the last step.
 */
export function assignNodesToSteps(nodes: DiagramNode[], stepTexts: string[], firstDrawingStep = 0): Map<string, number> {
  // Pass each step's title, text and diagram, not its *Breaks:* line: that names the next step's problem
  const texts = stepTexts.map((t) => ` ${normal(t)} `);
  const count = (pick: (n: DiagramNode) => string) => {
    const c = new Map<string, number>();
    for (const n of nodes) for (const w of new Set(wordsOf(pick(n)))) c.set(w, (c.get(w) ?? 0) + 1);
    return c;
  };
  const nameCount = count((n) => n.name);
  const labelCount = count((n) => n.label);
  const mentions = (t: string, w: string) => t.includes(` ${w} `) || t.includes(` ${w}s `);
  const last = Math.max(firstDrawingStep, stepTexts.length - 1);

  // "Kafka: clicks" → head "Kafka" (the technology) is tried before the tail ("clicks")
  const headOf = (name: string) => (name.includes(":") ? name.split(":")[0] : name);
  const headCount = count((n) => headOf(n.name));

  const result = new Map<string, number>();
  for (const n of nodes) {
    const full = normal(n.name);
    const find = (test: (t: string) => boolean) => {
      for (let i = firstDrawingStep; i < texts.length; i++) if (test(texts[i])) return i;
      return -1;
    };
    const tries = [
      (t: string) => full.length >= 2 && t.includes(` ${full} `),
      (t: string) => wordsOf(headOf(n.name)).filter((w) => headCount.get(w) === 1).some((w) => mentions(t, w)),
      (t: string) => wordsOf(n.name).filter((w) => nameCount.get(w) === 1).some((w) => mentions(t, w)),
      (t: string) => wordsOf(n.label).filter((w) => labelCount.get(w) === 1).some((w) => mentions(t, w)),
    ];
    let at = -1;
    for (const test of tries) {
      at = find(test);
      if (at >= 0) break;
    }
    if (at < 0 && ENTRY.test(n.name)) at = firstDrawingStep;
    result.set(n.id, at >= 0 ? at : last);
  }
  return result;
}

/** The "every box" row that best matches a node, by shared words (null if none share a word). */
export function partFor(node: DiagramNode, parts: { name: string; problem: string }[]) {
  const mine = new Set(wordsOf(node.label));
  let best: { part: (typeof parts)[number]; score: number } | null = null;
  for (const part of parts) {
    const score = wordsOf(part.name).filter((w) => mine.has(w) || mine.has(w.replace(/s$/, ""))).length;
    if (score > 0 && (!best || score > best.score)) best = { part, score };
  }
  return best?.part ?? null;
}

/** The text a build step is matched on: title, body and its own diagram (not *Breaks:*). */
export const stepText = (s: BuildStep) => `${s.title} ${s.md} ${s.mermaid ?? ""}`;

// ─── Estimation defaults for the calculator (HLD) ─────────────────────────────

const UNIT: Record<string, number> = { k: 1e3, m: 1e6, b: 1e9, bn: 1e9 };
const BYTES: Record<string, number> = { b: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12 };

/** Best-effort starting values for the calculator, read from the guide's numbers. */
export function estimationDefaults(content: string) {
  const perDay = content.match(/(\d+(?:\.\d+)?)\s*(k|m|bn|b)\b[^\n|]{0,25}?\/\s*day/i);
  const ratio = content.match(/(\d+)\s*:\s*1\b/);
  const size = content.match(/(?:size|per (?:link|item|message|record|object|event|row)|each)[^\n|]*\|[^\n|]*\|\s*~?\s*(\d+(?:\.\d+)?)\s*(kb|mb|gb|b)\b/i);
  return {
    writesPerDay: perDay ? Number(perDay[1]) * (UNIT[perDay[2].toLowerCase()] ?? 1) : 1e7,
    readWriteRatio: ratio ? Number(ratio[1]) : 10,
    bytesPerItem: size ? Number(size[1]) * (BYTES[size[2].toLowerCase()] ?? 1) : 1e3,
  };
}

// ─── Recall prompts ───────────────────────────────────────────────────────────

/** What to try from memory before the section is revealed. */
export function recallPrompt(section: Pick<WalkthroughSection, "key" | "title">): string {
  const t = section.title.toLowerCase();
  if (t.startsWith("requirement")) return "List the functional requirements, then the non-functional ones with numbers. What is out of scope?";
  if (t.startsWith("estimat")) return "Do the back-of-envelope numbers: volume, peak, storage. What does each number decide?";
  if (t.includes("entit")) return "Name the core entities and the fields that matter.";
  if (t.startsWith("api")) return "Write the main endpoints or interfaces: method, path, what goes in and what comes back.";
  if (t.startsWith("high-level") || t.startsWith("high level")) return "Sketch the boxes and arrows. Which path is the hot one, and why?";
  if (t.startsWith("deep")) return "Which three deep dives would you pick? For each: the problem and your fix.";
  if (t.startsWith("wrap")) return "Sum up the design and its main trade-offs in 30 seconds. What would you measure?";
  return "What would you say here? Answer first, then compare.";
}
