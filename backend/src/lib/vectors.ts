import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import { env } from "@/config/env.js";

/**
 * Vector store on sqlite-vec, in its own file (db/vectors.db).
 *
 * Kept apart from app.db because Prisma's adapter can't load extensions, and
 * `prisma migrate` would see vec0 tables as drift. Rows link to Prisma by id:
 * chunk_embeddings.chunk_id = Chunk.id.
 */
let db: Database.Database | undefined;

function getDb(): Database.Database {
  if (!db) throw new Error("Vector store not opened. Call openVectorStore() first.");
  return db;
}

/** Opens vectors.db, loads sqlite-vec and creates the table if needed. */
export function openVectorStore(): void {
  if (db) return;
  db = new Database(env.VECTOR_DB_PATH);
  db.pragma("journal_mode = WAL");
  sqliteVec.load(db);
  // The dimension is fixed at creation: changing the embedding model means
  // dropping this table and re-embedding every chunk.
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS chunk_embeddings USING vec0(
      chunk_id INTEGER PRIMARY KEY,
      embedding float[${env.EMBEDDING_DIM}] distance_metric=cosine
    )
  `);
}

export function closeVectorStore(): void {
  db?.close();
  db = undefined;
}

/** Inserts or replaces a chunk's embedding (vec0 has no UPSERT, so delete + insert). */
export function upsertEmbedding(chunkId: number, embedding: Float32Array): void {
  const store = getDb();
  const replace = store.transaction(() => {
    store.prepare("DELETE FROM chunk_embeddings WHERE chunk_id = ?").run(BigInt(chunkId));
    store
      .prepare("INSERT INTO chunk_embeddings (chunk_id, embedding) VALUES (?, ?)")
      .run(BigInt(chunkId), embedding);
  });
  replace();
}

export function deleteEmbedding(chunkId: number): void {
  getDb().prepare("DELETE FROM chunk_embeddings WHERE chunk_id = ?").run(BigInt(chunkId));
}

/** k nearest chunks by cosine distance (0 = same direction, 2 = opposite). */
export function searchSimilar(
  query: Float32Array,
  k = 5
): { chunkId: number; distance: number }[] {
  const rows = getDb()
    .prepare(
      `SELECT chunk_id, distance FROM chunk_embeddings
       WHERE embedding MATCH ? AND k = ?
       ORDER BY distance`
    )
    .all(query, k) as { chunk_id: number | bigint; distance: number }[];
  return rows.map((r) => ({ chunkId: Number(r.chunk_id), distance: r.distance }));
}

export function getVecVersion(): string {
  const row = getDb().prepare("SELECT vec_version() AS v").get() as { v: string };
  return row.v;
}
