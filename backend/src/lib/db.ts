/**
 * Database lifecycle hooks, used by src/index.ts (startup/shutdown) and the
 * /health endpoint in src/app.ts.
 *
 * Two SQLite files in the repo-root db/ folder:
 *   - app.db      relational data, through Prisma (this file)
 *   - vectors.db  embeddings, through sqlite-vec (src/lib/vectors.ts)
 */
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client.js";
import { env } from "@/config/env.js";
import { closeVectorStore, getVecVersion, openVectorStore } from "@/lib/vectors.js";

const adapter = new PrismaBetterSqlite3({ url: env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });

/** Opens both databases. Called before the server starts listening. */
export async function connectDB(): Promise<void> {
  await prisma.$connect();
  // WAL lets reads run while a write is in progress; the setting persists in the file
  await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL");
  openVectorStore();
}

/** Closes both databases. Called during graceful shutdown. */
export async function disconnectDB(): Promise<void> {
  await prisma.$disconnect();
  closeVectorStore();
}

/** Connection status reported by /health. */
export async function getDbStatus(): Promise<string | undefined> {
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    return `connected (sqlite-vec ${getVecVersion()})`;
  } catch {
    return "disconnected";
  }
}
