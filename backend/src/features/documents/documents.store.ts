import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/config/env.js";

/**
 * Document bodies on disk: one file per document, db/jsons/<id>.<format>.
 * Writes go to a temp file and are renamed into place, so a crash never
 * leaves a half-written body behind.
 */
const storeDir = () => path.resolve(env.DOCUMENT_STORE_DIR);

export const hashOf = (body: string) => createHash("sha256").update(body).digest("hex");

export const fileNameFor = (id: string, format: string) => `${id}.${format}`;

export async function writeBody(fileName: string, body: string): Promise<void> {
  const dir = storeDir();
  await mkdir(dir, { recursive: true });
  const tmp = path.join(dir, `.${fileName}.${process.pid}.tmp`);
  await writeFile(tmp, body, "utf8");
  await rename(tmp, path.join(dir, fileName));
}

export async function readBody(fileName: string): Promise<string> {
  return readFile(path.join(storeDir(), path.basename(fileName)), "utf8");
}

export async function deleteBody(fileName: string): Promise<void> {
  await rm(path.join(storeDir(), path.basename(fileName)), { force: true });
}
