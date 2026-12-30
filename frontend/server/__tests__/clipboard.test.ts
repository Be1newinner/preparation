import { describe, expect, it } from "vitest";
import { clipboardIntent, clipboardNote, looksLikeCode } from "@/lib/clipboard";

const TS = "function twoSum(nums: number[], target: number) {\n  const seen = new Map();\n  return [];\n}";
const PY = "def total(nums):\n    s = 0\n    for n in nums:\n        s += n\n    return s + nums[0]";

describe("clipboard for Lara", () => {
  it("is read only for a question about their code or the clipboard", () => {
    for (const q of ["Lara, how is my code?", "check my two sum solution", "Is this code correct?", "what's wrong with my function"]) expect([q, clipboardIntent(q)]).toEqual([q, "code"]);
    for (const q of ["look at my clipboard", "explain what I copied", "I have copied it, take a look"]) expect([q, clipboardIntent(q)]).toEqual([q, "named"]);
    for (const q of ["What is a hash map?", "what should I do next today?", "how is a list copied in JS?", "how is my code?\n```ts\nx\n```"]) expect([q, clipboardIntent(q)]).toEqual([q, null]);
  });

  it("tells code from other text", () => {
    for (const t of [TS, PY]) expect(looksLikeCode(t)).toBe(true);
    for (const t of ["hunter2!Pass{word}", "API_KEY=sk-live-1234567890abcdef", "Hi Asha, the meeting (weekly) moved to 5 pm; see you there.", "https://leetcode.com/problems/two-sum/?a=b"]) expect([t, looksLikeCode(t)]).toEqual([t, false]);
  });

  it("shares code, never other text unless the clipboard was named", () => {
    expect(clipboardNote("code", TS, null)).toEqual({ note: `From my clipboard:\n\`\`\`\n${TS}\n\`\`\``, shared: TS });
    expect(clipboardNote("code", "hunter2-secret", null).note).not.toContain("hunter2");
    expect(clipboardNote("named", "some words", null).note).toContain("some words");
    expect(clipboardNote("code", TS, TS).note).not.toContain("twoSum");
    expect(clipboardNote("code", null, null).shared).toBeUndefined();
  });

  it("fits a message and survives code fences inside the text", () => {
    expect(clipboardNote("named", "x".repeat(50_000), null).note.length).toBeLessThan(15_000);
    expect(clipboardNote("named", "```js\n1\n```", null).note).toContain("\n````\n");
  });
});
