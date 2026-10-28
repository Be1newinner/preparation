-- AlterTable
ALTER TABLE "Story" ADD COLUMN "lastShown" TEXT;
ALTER TABLE "Story" ADD COLUMN "writtenAt" TEXT;

-- CreateTable
CREATE TABLE "StoryIdea" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "topic" TEXT NOT NULL,
    "usedOn" TEXT,
    "storyId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
