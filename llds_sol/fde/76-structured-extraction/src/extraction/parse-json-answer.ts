/** Models often wrap JSON in a code fence or a sentence, so take the outermost object. */
export function parseJsonAnswer(answer: string): unknown {
  const start = answer.indexOf("{");
  const end = answer.lastIndexOf("}");
  if (start === -1 || end < start) throw new Error("the answer has no JSON object");
  try {
    return JSON.parse(answer.slice(start, end + 1));
  } catch {
    throw new Error("the answer is not valid JSON");
  }
}
