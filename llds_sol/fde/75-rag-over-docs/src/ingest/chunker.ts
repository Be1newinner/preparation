/**
 * Packs whole sentences into chunks of at most maxChars. Each chunk repeats the last sentence of
 * the one before, so an answer that crosses a border is still in one piece.
 * One sentence longer than maxChars becomes its own, larger chunk.
 */
export function chunkText(text: string, maxChars: number): string[] {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current: string[] = [];

  for (const sentence of sentences) {
    if (current.length > 0 && [...current, sentence].join(" ").length > maxChars) {
      chunks.push(current.join(" "));
      const overlap = current[current.length - 1];
      current = `${overlap} ${sentence}`.length <= maxChars ? [overlap] : [];
    }
    current.push(sentence);
  }
  if (current.length > 0) chunks.push(current.join(" "));
  return chunks;
}
