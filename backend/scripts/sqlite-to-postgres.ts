/**
 * One-time copy: db/app.db (old SQLite database) → Postgres (DATABASE_URL).
 *
 *   pnpm db:deploy                           # create the tables first
 *   pnpm db:from-sqlite                       # refuses if Postgres already has rows
 *   pnpm db:from-sqlite --force               # empties the Postgres tables, then copies
 *   pnpm db:from-sqlite --sqlite ../db/x.db   # copy from another file (e.g. a backup)
 *
 * Copies every table in foreign-key order inside one transaction, converts SQLite's
 * 0/1 booleans and ISO-text dates by the Postgres column type, moves each serial
 * sequence past the highest id SQLite ever issued, and checks row counts.
 * The SQLite file is opened read-only and never changed.
 */
import "dotenv/config";
import path from "node:path";
import Database from "better-sqlite3";
import pg from "pg";

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
};
const force = process.argv.includes("--force");
const sqlitePath = path.resolve(arg("--sqlite") ?? "../db/app.db");
const url = process.env["DATABASE_URL"];
if (!url?.startsWith("postgres")) throw new Error("DATABASE_URL must point at Postgres");

// Parents before children (every @relation in prisma/schema.prisma).
const TABLES = [
  "Document",
  "Lesson",
  "LessonProblem",
  "Story",
  "StoryCheck",
  "StoryIdea",
  "TeamMeeting",
  "Chunk",
  "DocumentVersion",
  "DsaWeek",
  "DsaDay",
  "DsaProblem",
  "DsaAttempt",
  "DsaLearning",
  "ReviewCard",
  "ReviewResult",
  "CheckIn",
  "CheckInTask",
  "QuizAnswer",
  "AppState",
  "ChatSession",
  "ChatMessage",
  "TeamInboxItem",
  "TeamDecision",
  "TeamRejected",
  "TeamNeed",
  "TeamChange",
  "DesignProblem",
  "DesignSession",
  "DesignLearning",
];

const q = (id: string) => `"${id.replace(/"/g, '""')}"`;

function convert(value: unknown, pgType: string): unknown {
  if (value === null || value === undefined) return null;
  if (pgType === "boolean") return value === 1 || value === 1n || value === true || value === "true";
  if (pgType.startsWith("timestamp")) {
    // Prisma's SQLite adapter wrote ISO text; older rows may be epoch milliseconds
    const d = typeof value === "number" || typeof value === "bigint" ? new Date(Number(value)) : new Date(String(value));
    if (Number.isNaN(d.getTime())) throw new Error(`Bad date: ${String(value)}`);
    // Prisma's columns are `timestamp` (no time zone) holding UTC. Send UTC text: a JS Date
    // would be sent in the machine's local time zone and shift every value (IST: +5:30).
    return d.toISOString();
  }
  if (typeof value === "bigint") return value.toString();
  return value;
}

async function main() {
  const lite = new Database(sqlitePath, { readonly: true, fileMustExist: true });
  const client = new pg.Client({ connectionString: url });
  await client.connect();

  const liteTables = new Set(
    (lite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((r) => r.name)
  );
  const missing = TABLES.filter((t) => !liteTables.has(t));
  if (missing.length) throw new Error(`Not in ${sqlitePath}: ${missing.join(", ")}`);
  const unknown = [...liteTables].filter(
    (t) => !TABLES.includes(t) && t !== "_prisma_migrations" && !t.startsWith("sqlite_")
  );
  if (unknown.length) throw new Error(`Tables this script doesn't know (add them to TABLES): ${unknown.join(", ")}`);

  const existing = await client.query<{ n: string }>(
    `SELECT ${TABLES.map((t) => `(SELECT count(*) FROM ${q(t)})`).join(" + ")} AS n`
  );
  if (Number(existing.rows[0]!.n) > 0 && !force) {
    throw new Error(`Postgres already has ${existing.rows[0]!.n} rows. Re-run with --force to replace them.`);
  }

  const liteSeq = new Map(
    (lite.prepare("SELECT name, seq FROM sqlite_sequence").all() as { name: string; seq: number }[]).map((r) => [
      r.name,
      r.seq,
    ])
  );

  const report: { table: string; sqlite: number; postgres: number }[] = [];
  await client.query("BEGIN");
  try {
    if (force) await client.query(`TRUNCATE ${TABLES.map(q).join(", ")} RESTART IDENTITY CASCADE`);

    for (const table of TABLES) {
      const cols = (
        await client.query<{ column_name: string; data_type: string; column_default: string | null }>(
          `SELECT column_name, data_type, column_default FROM information_schema.columns
           WHERE table_schema = current_schema() AND table_name = $1`,
          [table]
        )
      ).rows;
      const liteCols = new Set((lite.prepare(`PRAGMA table_info(${q(table)})`).all() as { name: string }[]).map((c) => c.name));
      // Columns only Postgres has (Chunk.embedding) keep their default
      const shared = cols.filter((c) => liteCols.has(c.column_name));
      const extra = [...liteCols].filter((c) => !cols.some((pc) => pc.column_name === c));
      if (extra.length) throw new Error(`${table}: columns missing in Postgres: ${extra.join(", ")}`);

      const rows = lite.prepare(`SELECT * FROM ${q(table)}`).all() as Record<string, unknown>[];
      const BATCH = 200;
      for (let i = 0; i < rows.length; i += BATCH) {
        const chunk = rows.slice(i, i + BATCH);
        const params: unknown[] = [];
        const tuples = chunk.map((row) => {
          const ph = shared.map((c) => {
            params.push(convert(row[c.column_name], c.data_type));
            return `$${params.length}`;
          });
          return `(${ph.join(", ")})`;
        });
        await client.query(
          `INSERT INTO ${q(table)} (${shared.map((c) => q(c.column_name)).join(", ")}) VALUES ${tuples.join(", ")}`,
          params
        );
      }

      // Serial id: continue after the highest id SQLite ever handed out (AUTOINCREMENT never reuses ids)
      const serial = cols.find((c) => c.column_name === "id" && c.column_default?.startsWith("nextval("));
      if (serial) {
        const max = await client.query<{ m: string | null }>(`SELECT max(id) AS m FROM ${q(table)}`);
        const next = Math.max(Number(max.rows[0]!.m ?? 0), liteSeq.get(table) ?? 0);
        // is_called = false when empty, so the first id is 1
        await client.query(`SELECT setval(pg_get_serial_sequence($1, 'id'), $2, $3)`, [q(table), Math.max(next, 1), next > 0]);
      }

      const count = await client.query<{ n: string }>(`SELECT count(*) AS n FROM ${q(table)}`);
      report.push({ table, sqlite: rows.length, postgres: Number(count.rows[0]!.n) });
    }

    const bad = report.filter((r) => r.sqlite !== r.postgres);
    if (bad.length) throw new Error(`Row counts differ: ${JSON.stringify(bad)}`);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    await client.end();
    lite.close();
  }

  console.table(report);
  console.log(`✅ Copied ${report.reduce((s, r) => s + r.postgres, 0)} rows from ${sqlitePath}`);
}

main().catch((e) => {
  console.error("❌", e instanceof Error ? e.message : e);
  process.exit(1);
});
