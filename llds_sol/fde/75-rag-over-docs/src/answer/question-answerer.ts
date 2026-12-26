import type { Embedder } from "../retrieval/embedder.ts";
import type { VectorStore } from "../retrieval/vector-store.ts";
import type { AnswerWriter } from "./answer-writer.ts";

export type Answer =
  | { status: "answered"; text: string; sources: { chunkId: string; title: string }[] }
  | { status: "not-found" };

export interface RetrievalOptions {
  maxChunks: number;
  /** Below this, a chunk isn't about the question. Tune it on real questions. */
  minScore: number;
}

export class QuestionAnswerer {
  private readonly embedder: Embedder;
  private readonly store: VectorStore;
  private readonly writer: AnswerWriter;
  private readonly options: RetrievalOptions;

  constructor(embedder: Embedder, store: VectorStore, writer: AnswerWriter, options: RetrievalOptions) {
    this.embedder = embedder;
    this.store = store;
    this.writer = writer;
    this.options = options;
  }

  async ask(tenantId: string, question: string): Promise<Answer> {
    const [vector] = await this.embedder.embed([question]);
    const found = await this.store.search(tenantId, vector, this.options.maxChunks);
    const relevant = found.filter((f) => f.score >= this.options.minScore).map((f) => f.chunk);
    if (relevant.length === 0) return { status: "not-found" }; // no LLM call: it could only guess

    const draft = await this.writer.write(question, relevant);
    // Keep only citations of chunks we really gave it. None left means there's no support for the answer.
    const cited = relevant.filter((chunk) => draft.citedChunkIds.includes(chunk.id));
    if (cited.length === 0) return { status: "not-found" };
    return { status: "answered", text: draft.text, sources: cited.map((c) => ({ chunkId: c.id, title: c.title })) };
  }
}
