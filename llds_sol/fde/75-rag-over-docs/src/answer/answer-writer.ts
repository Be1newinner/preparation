import type { Chunk } from "../entities/chunk.ts";

export interface DraftAnswer {
  text: string;
  /** Ids of the chunks the model says it used. */
  citedChunkIds: string[];
}

/** The seam for the LLM. The prompt asks it to use only these chunks and to cite them. */
export interface AnswerWriter {
  write(question: string, chunks: Chunk[]): Promise<DraftAnswer>;
}
