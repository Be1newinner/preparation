/**
 * One-time copy: document bodies on disk (db/jsons/<id>.<format>) → Document.content.
 *
 *   pnpm db:bodies-to-db                     # fills every row whose content is still NULL
 *   pnpm db:bodies-to-db --dir ../db/jsons   # read the files from another folder
 *
 * Runs between migration 20261124130000 (adds the nullable column) and 20261124130100
 * (makes it required, drops contentPath). Each file is checked against the row's
 * contentHash (sha256); a missing or changed file stops the run before anything is written.
 * The files are only read, never changed or deleted.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const argAt = process.argv.indexOf("--dir");
const dir = path.resolve(argAt > -1 ? process.argv[argAt + 1]! : "../db/jsons");
const url = process.env["DATABASE_URL"];
if (!url) throw new Error("DATABASE_URL is not set");

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const { rows } = await client.query<{ id: string; format: string; contentPath: string | null; contentHash: string }>(
    `SELECT id, format, "contentPath", "contentHash" FROM "Document" WHERE content IS NULL ORDER BY id`
  );
  const bodies: { id: string; body: string }[] = [];
  const problems: string[] = [];
  for (const r of rows) {
    const file = path.join(dir, path.basename(r.contentPath ?? `${r.id}.${r.format}`));
    const body = await readFile(file, "utf8").catch(() => null);
    if (body === null) problems.push(`missing file ${file}`);
    else if (sha256(body) !== r.contentHash) problems.push(`hash differs for ${file}`);
    else bodies.push({ id: r.id, body });
  }
  if (problems.length) {
    console.error(`❌ Nothing written. ${problems.length} problem(s):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  await client.query("BEGIN");
  for (const b of bodies) await client.query(`UPDATE "Document" SET content = $1 WHERE id = $2`, [b.body, b.id]);
  await client.query("COMMIT");
  const left = await client.query<{ n: string }>(`SELECT count(*) AS n FROM "Document" WHERE content IS NULL`);
  console.log(`✅ Copied ${bodies.length} bodies from ${dir}; rows still without content: ${left.rows[0]!.n}`);
} finally {
  await client.end();
}
