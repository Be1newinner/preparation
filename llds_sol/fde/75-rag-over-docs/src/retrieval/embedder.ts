/** The seam for an embedding model. Documents and questions must use the same one. */
export interface Embedder {
  embed(texts: string[]): Promise<number[][]>;
}

const STOP_WORDS = new Set("a an and are at can do does for how i in is it of on or the to we what when you your".split(" "));

/**
 * For the demo only: counts words, hashed into a fixed number of slots. It matches shared words,
 * not meaning. Use a real embedding model in production.
 */
export class WordHashEmbedder implements Embedder {
  private readonly dimensions: number;

  constructor(dimensions = 2048) {
    this.dimensions = dimensions;
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vector = new Array<number>(this.dimensions).fill(0);
      const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
      for (const word of words) if (!STOP_WORDS.has(word)) vector[this.slotOf(word)]++;
      return vector;
    });
  }

  private slotOf(word: string): number {
    let hash = 0;
    for (const char of word) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return hash % this.dimensions;
  }
}
