import type { SolutionFile } from "@/lib/api";

const EXTENSIONS: Record<string, string> = { ts: "ts", typescript: "ts", js: "js", javascript: "js", python: "py", py: "py" };

export const EXPLANATION_PATH = "explanation.md";

/**
 * A stored DSA solution is one markdown text with one code block. For the editor: that code as its
 * own file, then the whole text, unchanged.
 */
export function dsaSolutionFiles(solutionMd: string): SolutionFile[] {
  const explanation = { path: EXPLANATION_PATH, content: solutionMd };
  const block = solutionMd.match(/^```(\w+)[^\n]*\n([\s\S]*?)^```/m);
  const extension = block && EXTENSIONS[block[1].toLowerCase()];
  return extension ? [{ path: `solution.${extension}`, content: block[2] }, explanation] : [explanation];
}
