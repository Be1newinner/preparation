-- AlterTable
ALTER TABLE "Document" ADD COLUMN "summary" TEXT;

-- AlterTable
ALTER TABLE "DsaWeek" ADD COLUMN "intro" TEXT;

-- CreateTable
CREATE TABLE "DsaDay" (
    "week" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "focusMd" TEXT,

    PRIMARY KEY ("week", "day"),
    CONSTRAINT "DsaDay_week_fkey" FOREIGN KEY ("week") REFERENCES "DsaWeek" ("week") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DesignProblem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kind" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "track" TEXT NOT NULL,
    "tier" TEXT,
    "testing" TEXT NOT NULL,
    "askedAt" TEXT,
    "plannedWeek" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'todo',
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "DesignSession" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kind" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "dateNote" TEXT,
    "problemId" INTEGER,
    "project" TEXT,
    "projectPath" TEXT,
    "task" TEXT NOT NULL,
    "mode" TEXT,
    "timeSpent" TEXT,
    "verdict" TEXT NOT NULL DEFAULT 'pending',
    "verdictNote" TEXT,
    "selfScore" INTEGER,
    "reviewScore" INTEGER,
    "mainIssue" TEXT,
    "learningRef" TEXT,
    CONSTRAINT "DesignSession_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "DesignProblem" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DesignLearning" (
    "kind" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "mistake" TEXT NOT NULL,
    "seenIn" TEXT NOT NULL,
    "rule" TEXT NOT NULL,
    "repeatCount" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" DATETIME NOT NULL,

    PRIMARY KEY ("kind", "number")
);

-- CreateIndex
CREATE UNIQUE INDEX "DesignProblem_kind_number_key" ON "DesignProblem"("kind", "number");

-- CreateIndex
CREATE UNIQUE INDEX "DesignSession_kind_number_key" ON "DesignSession"("kind", "number");
