import type { Chunk, SourceDocument } from "../entities/chunk.ts";
import type { Embedder } from "../retrieval/embedder.ts";
import type { VectorStore } from "../retrieval/vector-store.ts";
import { chunkText } from "./chunker.ts";

export class DocumentIndexer {
  private readonly embedder: Embedder;
  private readonly store: VectorStore;
  private readonly maxChunkChars: number;

  constructor(embedder: Embedder, store: VectorStore, maxChunkChars: number) {
    this.embedder = embedder;
    this.store = store;
    this.maxChunkChars = maxChunkChars;
  }

  async index({ id, tenantId, title, text }: SourceDocument): Promise<number> {
    const chunks: Chunk[] = chunkText(text, this.maxChunkChars).map((chunk, i) => ({
      id: `${id}#${i + 1}`,
      documentId: id,
      tenantId,
      title,
      text: chunk,
    }));
    // The title goes into the vector too: it often holds the word people search for
    const vectors = await this.embedder.embed(chunks.map((c) => `${title}\n${c.text}`));
    await this.store.replaceDocument(tenantId, id, chunks.map((chunk, i) => ({ chunk, vector: vectors[i] })));
    return chunks.length;
  }
}
