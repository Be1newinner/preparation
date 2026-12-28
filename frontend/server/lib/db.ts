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
import pg from "pg";
import { PrismaClient } from "@server/generated/prisma/client";
import { env } from "@server/config/env";

/**
 * The route to the hosted DB (Vultr, Singapore) drops ~1 in 4 new TCP connections from some
 * networks; the kernel's SYN retries then stall that connect for 7–15 s. A healthy connect takes
 * 0.4–0.9 s, so give up on one after 3 s and open a fresh one instead of waiting it out.
 */
const CONNECT_ATTEMPTS = 3;
const isConnectTimeout = (e: unknown) =>
  e instanceof Error && /timeout exceeded when trying to connect|connection timeout/i.test(e.message);

/** A pg Pool whose connect() retries timed-out connects, in both its forms: the adapter awaits
 *  connect() for transactions, and pool.query() calls this.connect(callback) internally. */
function retryingPool(config: pg.PoolConfig): pg.Pool {
  const pool = new pg.Pool(config);
  const connectOnce = pool.connect.bind(pool) as () => Promise<pg.PoolClient>;
  const connectWithRetry = async (): Promise<pg.PoolClient> => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await connectOnce();
      } catch (e) {
        if (attempt >= CONNECT_ATTEMPTS || !isConnectTimeout(e)) throw e;
      }
    }
  };
  type Callback = (err: Error | undefined, client: pg.PoolClient | undefined, done: (release?: unknown) => void) => void;
  pool.connect = ((cb?: Callback) => {
    if (!cb) return connectWithRetry();
    connectWithRetry().then(
      (client) => cb(undefined, client, (release) => client.release(release as Error | boolean | undefined)),
      (err: Error) => cb(err, undefined, () => {})
    );
  }) as pg.Pool["connect"];
  return pool;
}

const globalForPrisma = globalThis as unknown as { prepPrisma?: PrismaClient };

// In `next dev`, `prisma generate` can run while the dev server is already up; replace a
// cached client if its generated delegates are older than the current schema.
const cached = globalForPrisma.prepPrisma;
const isCurrent = Boolean(
  cached && "pageAnnotation" in cached && "annotationEntry" in cached && "board" in cached && "concept" in cached
);
if (cached && !isCurrent) void cached.$disconnect().catch(() => {});

export const prisma = isCurrent
  ? cached!
  : new PrismaClient({
      adapter: new PrismaPg(
        retryingPool({
          connectionString: env.DATABASE_URL,
          // Per attempt (see retryingPool): fail fast on a stalled connect and retry.
          connectionTimeoutMillis: 3_000,
          // Locally, keep connections open between page visits: every new one costs ~0.5 s of
          // TCP + TLS to the remote DB and risks a stall. Serverless keeps its pool small and short.
          idleTimeoutMillis: env.HOSTED ? 10_000 : 10 * 60_000,
          keepAlive: true,
          max: env.HOSTED ? 3 : 10,
        })
      ),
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
