-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Document" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "date" TEXT,
    "format" TEXT NOT NULL DEFAULT 'md',
    "contentPath" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourcePath" TEXT,
    "synced" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Document" ("contentHash", "contentPath", "createdAt", "date", "format", "id", "kind", "sourcePath", "summary", "title", "updatedAt") SELECT "contentHash", "contentPath", "createdAt", "date", "format", "id", "kind", "sourcePath", "summary", "title", "updatedAt" FROM "Document";
DROP TABLE "Document";
ALTER TABLE "new_Document" RENAME TO "Document";
CREATE UNIQUE INDEX "Document_sourcePath_key" ON "Document"("sourcePath");
CREATE INDEX "Document_kind_date_idx" ON "Document"("kind", "date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
