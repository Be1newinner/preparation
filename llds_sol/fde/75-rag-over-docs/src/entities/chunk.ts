export interface SourceDocument {
  id: string;
  tenantId: string;
  title: string;
  text: string;
}

export interface Chunk {
  id: string;
  documentId: string;
  tenantId: string;
  title: string;
  text: string;
}

export interface ScoredChunk {
  chunk: Chunk;
  score: number;
}
