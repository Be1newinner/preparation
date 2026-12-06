/**
 * The Prisma client and the /health status check.
 *
 * One Postgres database (DATABASE_URL) through Prisma's pg adapter. Embeddings
 * are a pgvector column on Chunk (server/lib/vectors.ts), in the same database.
 *
 * One client per process: kept on globalThis so Next's dev reloads (and warm serverless
 * instances) reuse the pool instead of opening a new one per reload. Prisma connects lazily
 * on the first query.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@server/generated/prisma/client";
import { env } from "@server/config/env";

const globalForPrisma = globalThis as unknown as { prepPrisma?: PrismaClient };

// In `next dev`, `prisma generate` can run while the dev server is already up; replace a
// cached client if its generated delegates are older than the current schema.
const cached = globalForPrisma.prepPrisma;
const isCurrent = Boolean(
  cached && "pageAnnotation" in cached && "annotationEntry" in cached && "board" in cached
);
if (cached && !isCurrent) void cached.$disconnect().catch(() => {});

export const prisma = isCurrent
  ? cached!
  : new PrismaClient({
      adapter: new PrismaPg({
        connectionString: env.DATABASE_URL,
        // Fail fast instead of hanging until serverless function timeouts, and keep per-lambda pool small.
        connectionTimeoutMillis: 10_000,
        idleTimeoutMillis: env.HOSTED ? 10_000 : 30_000,
        max: env.HOSTED ? 3 : 10,
      }),
    });

globalForPrisma.prepPrisma = prisma;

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
