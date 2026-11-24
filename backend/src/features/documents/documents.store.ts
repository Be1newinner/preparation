import { createHash } from "node:crypto";

/**
 * Document bodies live in the database (Document.content); nothing is stored on disk.
 * contentHash (sha256 of the body) lets sync and the program files skip unchanged content.
 */
export const hashOf = (body: string) => createHash("sha256").update(body).digest("hex");
