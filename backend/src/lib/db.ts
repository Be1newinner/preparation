/**
 * Database lifecycle hooks, used by src/index.ts (startup/shutdown) and the
 * /health endpoint in src/app.ts.
 *
 * One Postgres database (DATABASE_URL) through Prisma's pg adapter. Embeddings
 * are a pgvector column on Chunk (src/lib/vectors.ts), in the same database.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client.js";
import { env } from "@/config/env.js";

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });

/** Connects to Postgres. Called before the server starts listening. */
export async function connectDB(): Promise<void> {
  await prisma.$connect();
  await prisma.$queryRaw`SELECT 1`; // fail at startup, not on the first request
}

/** Closes the pool. Called during graceful shutdown. */
export async function disconnectDB(): Promise<void> {
  await prisma.$disconnect();
}

/** Connection status reported by /health. */
export async function getDbStatus(): Promise<string | undefined> {
  try {
    const [row] = await prisma.$queryRaw<{ v: string | null }[]>`
      SELECT (SELECT extversion FROM pg_extension WHERE extname = 'vector') AS v`;
    return `connected (postgres, pgvector ${row?.v ?? "not installed"})`;
  } catch {
    return "disconnected";
  }
}
