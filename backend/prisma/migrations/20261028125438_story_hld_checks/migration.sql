-- AlterTable
ALTER TABLE "Story" ADD COLUMN "passedAt" TEXT;

-- CreateTable
CREATE TABLE "StoryCheck" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "storyId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "feedback" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StoryCheck_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story" ("documentId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "StoryCheck_storyId_date_idx" ON "StoryCheck"("storyId", "date");
