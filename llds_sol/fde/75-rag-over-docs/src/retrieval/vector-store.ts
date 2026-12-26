import type { Chunk, ScoredChunk } from "../entities/chunk.ts";

export interface VectorStore {
  /** Replaces every chunk of the document, so an updated document leaves nothing old behind. */
  replaceDocument(tenantId: string, documentId: string, items: { chunk: Chunk; vector: number[] }[]): Promise<void>;
  /** tenantId is required on purpose: a search can't forget it. */
  search(tenantId: string, vector: number[], limit: number): Promise<ScoredChunk[]>;
}

export class InMemoryVectorStore implements VectorStore {
  private items: { chunk: Chunk; vector: number[] }[] = [];

  async replaceDocument(tenantId: string, documentId: string, items: { chunk: Chunk; vector: number[] }[]): Promise<void> {
    const isOld = ({ chunk }: { chunk: Chunk }) => chunk.tenantId === tenantId && chunk.documentId === documentId;
    this.items = [...this.items.filter((item) => !isOld(item)), ...items];
  }

  async search(tenantId: string, vector: number[], limit: number): Promise<ScoredChunk[]> {
    return this.items
      .filter(({ chunk }) => chunk.tenantId === tenantId) // before ranking, not after
      .map((item) => ({ chunk: item.chunk, score: cosineSimilarity(vector, item.vector) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let squaresA = 0;
  let squaresB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    squaresA += a[i] ** 2;
    squaresB += b[i] ** 2;
  }
  return squaresA === 0 || squaresB === 0 ? 0 : dot / Math.sqrt(squaresA * squaresB);
}
