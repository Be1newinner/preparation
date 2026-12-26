import { describe, expect, it } from "vitest";
import { dsaSolutionFiles } from "@/lib/dsa-solution-files";

describe("DSA solution files", () => {
  it("splits out the code and keeps the full text", () => {
    const md = "### Approach\nx\n\n```python\ndef f():\n    return 1\n```\n\n### Complexity\nO(1)";
    expect(dsaSolutionFiles(md)).toEqual([
      { path: "solution.py", content: "def f():\n    return 1\n" },
      { path: "explanation.md", content: md },
    ]);
    expect(dsaSolutionFiles("```ts\nconst a = 1;\n```")[0].path).toBe("solution.ts");
  });

  it("shows only the text when there is no code it knows", () => {
    expect(dsaSolutionFiles("no code").map((f) => f.path)).toEqual(["explanation.md"]);
    expect(dsaSolutionFiles("```mermaid\nflowchart LR\n```").map((f) => f.path)).toEqual(["explanation.md"]);
  });
});
