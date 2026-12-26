import { describe, expect, it } from "vitest";
import {
  assignNodesToSteps,
  diagramNodes,
  estimationDefaults,
  isWalkthrough,
  minutesOf,
  parseWalkthrough,
  partFor,
  stepText,
} from "@/lib/walkthrough";

const GUIDE = `# Design a URL Shortener: 45-minute walkthrough

Backend HLD, Plan #1.

## 1. Requirements (5 min)

Shorten and redirect.

## 2. Estimations (3 min)

| Metric | Math | Result |
|---|---|---|
| New links | given | 100M/day |
| Storage per link | code + URL | ~500 B |

**Lines to say:** "Read-heavy: 100:1."

## 5. High-level design (10–15 min)

\`\`\`mermaid
flowchart LR
  U["Browser"] --> RS["Redirect Svc<br/>stateless"]
  RS --> C[("Redis cache")]
  RS --> DB[("KV DB<br/>partitioned")]
  RS --> K["Kafka"]
\`\`\`

## 5b. Build the HLD step by step (how to draw section 5 live)

Start small.

**Step 0: the numbers.** 300K redirects/s, storage per link.

**Step 1: one server, one table.**
\`\`\`mermaid
flowchart LR
  U["Browser"] --> S["App server"]
\`\`\`
Code = auto-increment id.
*Breaks:* one DB can't take 300K reads/s.

**Step 2: the read path.** Add Redis cache-aside behind a Redirect Svc.
*Breaks:* the counter is hot.

**Step 3: analytics.** Click events go to Kafka.

**Every box and the problem it solves**

| Box | Problem it solves |
|---|---|
| Redirect Svc + LB | 300K/s stateless reads |
| Redis cache | p99 < 50 ms |

**Self-check:** why 302 and not 301?

## 6. Deep dives (10–15 min, pick 3)

**A. Code generation.** Ranges.

**B. Hot keys.** Local LRU.

## 7. Wrap-up (3 min)

Trade-offs.
`;

describe("walkthrough parser", () => {
  it("recognises walkthroughs", () => {
    expect(isWalkthrough("Design X: 45-minute walkthrough", GUIDE)).toBe(true);
    expect(isWalkthrough("Thundering herd", "# Thundering herd\n\ntext")).toBe(false);
  });

  it("reads minutes, using the midpoint of a range", () => {
    expect(minutesOf("Requirements (5 min)")).toBe(5);
    expect(minutesOf("Deep dives (10–15 min, pick 3)")).toBe(12.5);
    expect(minutesOf("Build the HLD step by step (how to draw section 5 live)")).toBe(0);
  });

  it("splits sections, estimation, build steps, parts and deep dives", () => {
    const w = parseWalkthrough(GUIDE);
    expect(w.title).toBe("Design a URL Shortener: 45-minute walkthrough");
    expect(w.sections.map((s) => s.key)).toEqual(["1", "2", "5", "5b", "6", "7"]);
    expect(w.estimation?.table?.rows[0]).toEqual(["New links", "given", "100M/day"]);
    expect(w.estimation?.linesToSay).toBe('"Read-heavy: 100:1."');

    const build = w.build!;
    expect(build.intro).toBe("Start small.");
    expect(build.steps.map((s) => s.n)).toEqual([0, 1, 2, 3]);
    expect(build.steps[1].mermaid).toContain('S["App server"]');
    expect(build.steps[1].md).not.toContain("mermaid");
    expect(build.steps[1].breaks).toBe("one DB can't take 300K reads/s.");
    expect(build.steps[3].breaks).toBeNull();
    expect(build.parts).toEqual([
      { name: "Redirect Svc + LB", problem: "300K/s stateless reads" },
      { name: "Redis cache", problem: "p99 < 50 ms" },
    ]);
    expect(build.selfCheck).toBe("why 302 and not 301?");

    expect(w.finalDiagram).toContain('RS["Redirect Svc<br/>stateless"]');
    expect(w.deepDives?.items.map((d) => d.title)).toEqual(["Code generation", "Hot keys"]);
  });

  it("introduces each diagram box at the step that first mentions it", () => {
    const w = parseWalkthrough(GUIDE);
    const nodes = diagramNodes(w.finalDiagram!);
    expect(nodes.map((n) => n.name)).toEqual(["Browser", "Redirect Svc", "Redis cache", "KV DB", "Kafka"]);
    expect(nodes[1].label).toBe("Redirect Svc · stateless");

    const texts = w.build!.steps.map(stepText);
    const at = assignNodesToSteps(nodes, texts, 1);
    expect(at.get("U")).toBe(1); // entry point, and named in step 1's diagram
    expect(at.get("RS")).toBe(2);
    expect(at.get("C")).toBe(2);
    expect(at.get("K")).toBe(3);
    expect(at.get("DB")).toBe(3); // never mentioned: shown on the last step
  });

  it("matches a box to its row in the parts table", () => {
    const [, rs, cache, db] = diagramNodes(parseWalkthrough(GUIDE).finalDiagram!);
    const parts = parseWalkthrough(GUIDE).build!.parts;
    expect(partFor(rs, parts)?.problem).toBe("300K/s stateless reads");
    expect(partFor(cache, parts)?.problem).toBe("p99 < 50 ms");
    expect(partFor(db, parts)).toBeNull();
  });

  it("reads calculator defaults from the guide's numbers", () => {
    expect(estimationDefaults(GUIDE)).toEqual({ writesPerDay: 1e8, readWriteRatio: 100, bytesPerItem: 500 });
  });
});
