-- CreateTable
CREATE TABLE "TeamInboxItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "handledAt" TEXT,
    "response" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "TeamDecision" (
    "number" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "proposedBy" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "filesChanged" TEXT NOT NULL,
    "signal" TEXT NOT NULL,
    "checkBy" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "TeamRejected" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" TEXT NOT NULL,
    "proposal" TEXT NOT NULL,
    "by" TEXT NOT NULL,
    "whyNot" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "TeamNeed" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" TEXT NOT NULL,
    "what" TEXT NOT NULL,
    "why" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "open" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "TeamChange" (
    "date" TEXT NOT NULL PRIMARY KEY,
    "diff" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
