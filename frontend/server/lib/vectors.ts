import { prisma } from "@server/lib/db";
import { env } from "@server/config/env";

/**
 * Vector store on pgvector: Chunk.embedding is a vector(EMBEDDING_DIM) column.
 *
 * Prisma can't read or write `Unsupported("vector")` fields, so these helpers use
 * raw SQL. Distances are cosine (`<=>`): 0 = same direction, 2 = opposite.
 * No ANN index yet: exact search is fine for a few thousand chunks. Add an HNSW
 * index in a migration when it gets slow.
 */

/** pgvector's text format: "[0.1,0.2,…]". */
function toVectorLiteral(embedding: Float32Array): string {
  if (embedding.length !== env.EMBEDDING_DIM) {
    throw new Error(`Embedding has ${embedding.length} dims, expected ${env.EMBEDDING_DIM}`);
  }
  return `[${Array.from(embedding).join(",")}]`;
}

/** Sets (or replaces) a chunk's embedding and marks it embedded. */
export async function upsertEmbedding(chunkId: number, embedding: Float32Array): Promise<void> {
  const vec = toVectorLiteral(embedding);
  await prisma.$executeRaw`
    UPDATE "Chunk" SET embedding = ${vec}::vector, "embeddedAt" = now() WHERE id = ${chunkId}`;
}

export async function deleteEmbedding(chunkId: number): Promise<void> {
  await prisma.$executeRaw`
    UPDATE "Chunk" SET embedding = NULL, "embeddedAt" = NULL WHERE id = ${chunkId}`;
}

/** k nearest chunks by cosine distance. */
export async function searchSimilar(
  query: Float32Array,
  k = 5
): Promise<{ chunkId: number; distance: number }[]> {
  const vec = toVectorLiteral(query);
  const rows = await prisma.$queryRaw<{ id: number; distance: number }[]>`
    SELECT id, embedding <=> ${vec}::vector AS distance
    FROM "Chunk"
    WHERE embedding IS NOT NULL
    ORDER BY distance
    LIMIT ${k}`;
  return rows.map((r) => ({ chunkId: r.id, distance: Number(r.distance) }));
}

export async function getVecVersion(): Promise<string> {
  const rows = await prisma.$queryRaw<{ v: string }[]>`
    SELECT extversion AS v FROM pg_extension WHERE extname = 'vector'`;
  return rows[0]?.v ?? "not installed";
}
