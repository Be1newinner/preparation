-- CreateTable
CREATE TABLE "ReviewCard" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "cue" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "sourceMd" TEXT NOT NULL DEFAULT '',
    "box" INTEGER NOT NULL DEFAULT 1,
    "nextDue" TEXT,
    "holdNote" TEXT,
    "retired" BOOLEAN NOT NULL DEFAULT false,
    "lastResult" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ReviewResult" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cardCode" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "boxBefore" INTEGER NOT NULL,
    "boxAfter" INTEGER NOT NULL,
    "source" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReviewResult_cardCode_fkey" FOREIGN KEY ("cardCode") REFERENCES "ReviewCard" ("code") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CheckIn" (
    "lessonId" TEXT NOT NULL PRIMARY KEY,
    "energy" INTEGER,
    "load" TEXT,
    "confidenceDsa" INTEGER,
    "confidenceSd1" INTEGER,
    "confidenceSd2" INTEGER,
    "confidenceMain" INTEGER,
    "confidenceLld" INTEGER,
    "confused" TEXT,
    "remembered" TEXT,
    "tomorrow" TEXT,
    "quizScore" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CheckIn_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("documentId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CheckInTask" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "checkInId" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT,
    CONSTRAINT "CheckInTask_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "CheckIn" ("lessonId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuizAnswer" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "checkInId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "cardCode" TEXT,
    "note" TEXT,
    CONSTRAINT "QuizAnswer_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "CheckIn" ("lessonId") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppState" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE INDEX "ReviewCard_nextDue_idx" ON "ReviewCard"("nextDue");

-- CreateIndex
CREATE UNIQUE INDEX "CheckInTask_checkInId_task_key" ON "CheckInTask"("checkInId", "task");
