/*
  Warnings:

  - Added the required column `contentHash` to the `Document` table without a default value. This is not possible if the table is not empty.
  - Made the column `contentPath` on table `Document` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateTable
CREATE TABLE "Lesson" (
    "documentId" TEXT NOT NULL PRIMARY KEY,
    "number" INTEGER NOT NULL,
    "weekday" TEXT NOT NULL,
    "week" INTEGER,
    "day" INTEGER,
    "topic" TEXT NOT NULL,
    "tasksTotal" INTEGER NOT NULL DEFAULT 0,
    "tasksDone" INTEGER NOT NULL DEFAULT 0,
    "checkInDone" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "Lesson_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LessonProblem" (
    "lessonId" TEXT NOT NULL,
    "lcNumber" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "optional" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,

    PRIMARY KEY ("lessonId", "lcNumber"),
    CONSTRAINT "LessonProblem_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("documentId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Story" (
    "documentId" TEXT NOT NULL PRIMARY KEY,
    "number" INTEGER,
    "category" TEXT,
    "takeaway" TEXT,
    "status" TEXT NOT NULL DEFAULT 'skipped',
    "shownCount" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "Story_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamMeeting" (
    "documentId" TEXT NOT NULL PRIMARY KEY,
    "present" TEXT NOT NULL,
    CONSTRAINT "TeamMeeting_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DsaWeek" (
    "week" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "DsaProblem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "week" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "slot" TEXT NOT NULL,
    "lcNumber" INTEGER,
    "title" TEXT NOT NULL,
    "url" TEXT,
    "level" TEXT NOT NULL,
    "pattern" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "dateSolved" TEXT,
    "gotItCold" BOOLEAN,
    "gotItColdNote" TEXT,
    "resolveDue" TEXT,
    "keyTakeaway" TEXT NOT NULL DEFAULT '',
    "solvedCold" TEXT,
    "nextDue" TEXT,
    "recallCard" TEXT,
    "retentionNotes" TEXT,
    "retroMd" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DsaProblem_week_fkey" FOREIGN KEY ("week") REFERENCES "DsaWeek" ("week") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DsaAttempt" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "problemId" TEXT NOT NULL,
    "n" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "verdict" TEXT NOT NULL,
    "note" TEXT,
    "session" TEXT,
    "date" TEXT,
    "issue" TEXT,
    "why" TEXT,
    "fix" TEXT,
    "bodyMd" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DsaAttempt_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "DsaProblem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DsaLearning" (
    "number" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "bodyMd" TEXT NOT NULL,
    "repeatCount" INTEGER NOT NULL DEFAULT 1,
    "lcRefs" TEXT NOT NULL DEFAULT '',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Document" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "date" TEXT,
    "format" TEXT NOT NULL DEFAULT 'md',
    "contentPath" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourcePath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Document" ("contentPath", "createdAt", "id", "kind", "title", "updatedAt") SELECT "contentPath", "createdAt", "id", "kind", "title", "updatedAt" FROM "Document";
DROP TABLE "Document";
ALTER TABLE "new_Document" RENAME TO "Document";
CREATE UNIQUE INDEX "Document_sourcePath_key" ON "Document"("sourcePath");
CREATE INDEX "Document_kind_date_idx" ON "Document"("kind", "date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Lesson_number_key" ON "Lesson"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Story_number_key" ON "Story"("number");

-- CreateIndex
CREATE INDEX "DsaProblem_lcNumber_idx" ON "DsaProblem"("lcNumber");

-- CreateIndex
CREATE UNIQUE INDEX "DsaProblem_week_slot_key" ON "DsaProblem"("week", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "DsaAttempt_problemId_n_key" ON "DsaAttempt"("problemId", "n");
