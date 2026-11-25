/**
 * Imports new/changed markdown from interviews/, lld/, job-search/ into documents
 * (one document per file). Same as POST /api/v1/documents/sync, without the server.
 *
 *   pnpm db:sync-docs
 */
import "dotenv/config";
import { prisma } from "@/lib/db.js";
import { syncFromRepo } from "@/features/documents/documents.service.js";

const result = await syncFromRepo();
console.log(
  `Documents: ${result.created} created, ${result.updated} updated, ${result.unchanged} unchanged, ${result.skipped} skipped.`
);
await prisma.$disconnect();
