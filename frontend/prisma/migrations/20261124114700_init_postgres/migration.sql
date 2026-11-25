-- pgvector: Chunk.embedding is vector(768). Hosted Postgres (Neon, Supabase, RDS) ships it; enable it once.
CREATE EXTENSION IF NOT EXISTS vector;

-- CreateTable
CREATE TABLE "Document" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "date" TEXT,
    "format" TEXT NOT NULL DEFAULT 'md',
    "contentPath" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "sourcePath" TEXT,
    "synced" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Document_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lesson" (
    "documentId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "weekday" TEXT NOT NULL,
    "week" INTEGER,
    "day" INTEGER,
    "topic" TEXT NOT NULL,
    "tasksTotal" INTEGER NOT NULL DEFAULT 0,
    "tasksDone" INTEGER NOT NULL DEFAULT 0,
    "checkInDone" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TEXT,

    CONSTRAINT "Lesson_pkey" PRIMARY KEY ("documentId")
);

-- CreateTable
CREATE TABLE "LessonProblem" (
    "lessonId" TEXT NOT NULL,
    "lcNumber" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "optional" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "batch" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "LessonProblem_pkey" PRIMARY KEY ("lessonId","lcNumber")
);

-- CreateTable
CREATE TABLE "Story" (
    "documentId" TEXT NOT NULL,
    "number" INTEGER,
    "category" TEXT,
    "takeaway" TEXT,
    "status" TEXT NOT NULL DEFAULT 'skipped',
    "shownCount" INTEGER NOT NULL DEFAULT 0,
    "lastShown" TEXT,
    "writtenAt" TEXT,
    "passedAt" TEXT,
    "source" TEXT NOT NULL DEFAULT 'daily',
    "track" TEXT NOT NULL DEFAULT 'hld',

    CONSTRAINT "Story_pkey" PRIMARY KEY ("documentId")
);

-- CreateTable
CREATE TABLE "StoryCheck" (
    "id" SERIAL NOT NULL,
    "storyId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoryCheck_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoryIdea" (
    "id" SERIAL NOT NULL,
    "topic" TEXT NOT NULL,
    "usedOn" TEXT,
    "storyId" TEXT,
    "track" TEXT NOT NULL DEFAULT 'hld',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoryIdea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamMeeting" (
    "documentId" TEXT NOT NULL,
    "present" TEXT NOT NULL,

    CONSTRAINT "TeamMeeting_pkey" PRIMARY KEY ("documentId")
);

-- CreateTable
CREATE TABLE "Chunk" (
    "id" SERIAL NOT NULL,
    "documentId" TEXT NOT NULL,
    "idx" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "embeddedAt" TIMESTAMP(3),
    "embedding" vector(768),

    CONSTRAINT "Chunk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DsaWeek" (
    "week" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "intro" TEXT,

    CONSTRAINT "DsaWeek_pkey" PRIMARY KEY ("week")
);

-- CreateTable
CREATE TABLE "DsaDay" (
    "week" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "focusMd" TEXT,

    CONSTRAINT "DsaDay_pkey" PRIMARY KEY ("week","day")
);

-- CreateTable
CREATE TABLE "DsaProblem" (
    "id" TEXT NOT NULL,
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
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DsaProblem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DsaAttempt" (
    "id" SERIAL NOT NULL,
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
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DsaAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DsaLearning" (
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "bodyMd" TEXT NOT NULL,
    "repeatCount" INTEGER NOT NULL DEFAULT 1,
    "lcRefs" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DsaLearning_pkey" PRIMARY KEY ("number")
);

-- CreateTable
CREATE TABLE "ReviewCard" (
    "code" TEXT NOT NULL,
    "cue" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "sourceMd" TEXT NOT NULL DEFAULT '',
    "box" INTEGER NOT NULL DEFAULT 1,
    "nextDue" TEXT,
    "holdNote" TEXT,
    "retired" BOOLEAN NOT NULL DEFAULT false,
    "lastResult" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReviewCard_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "ReviewResult" (
    "id" SERIAL NOT NULL,
    "cardCode" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "boxBefore" INTEGER NOT NULL,
    "boxAfter" INTEGER NOT NULL,
    "source" TEXT,
    "answer" TEXT,
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReviewResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckIn" (
    "lessonId" TEXT NOT NULL,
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
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CheckIn_pkey" PRIMARY KEY ("lessonId")
);

-- CreateTable
CREATE TABLE "CheckInTask" (
    "id" SERIAL NOT NULL,
    "checkInId" TEXT NOT NULL,
    "task" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "CheckInTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuizAnswer" (
    "id" SERIAL NOT NULL,
    "checkInId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "cardCode" TEXT,
    "note" TEXT,

    CONSTRAINT "QuizAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppState" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppState_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "DocumentVersion" (
    "id" SERIAL NOT NULL,
    "documentId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatSession" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" SERIAL NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tools" TEXT,
    "page" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamInboxItem" (
    "id" SERIAL NOT NULL,
    "date" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "handledAt" TEXT,
    "response" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamInboxItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamDecision" (
    "number" INTEGER NOT NULL,
    "date" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "proposedBy" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "filesChanged" TEXT NOT NULL,
    "signal" TEXT NOT NULL,
    "checkBy" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamDecision_pkey" PRIMARY KEY ("number")
);

-- CreateTable
CREATE TABLE "TeamRejected" (
    "id" SERIAL NOT NULL,
    "date" TEXT NOT NULL,
    "proposal" TEXT NOT NULL,
    "by" TEXT NOT NULL,
    "whyNot" TEXT NOT NULL,

    CONSTRAINT "TeamRejected_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamNeed" (
    "id" SERIAL NOT NULL,
    "date" TEXT NOT NULL,
    "what" TEXT NOT NULL,
    "why" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "open" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "TeamNeed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamChange" (
    "date" TEXT NOT NULL,
    "diff" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamChange_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "DesignProblem" (
    "id" SERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "track" TEXT NOT NULL,
    "tier" TEXT,
    "testing" TEXT NOT NULL,
    "askedAt" TEXT,
    "plannedWeek" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'todo',
    "notes" TEXT,

    CONSTRAINT "DesignProblem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DesignSession" (
    "id" SERIAL NOT NULL,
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

    CONSTRAINT "DesignSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DesignLearning" (
    "kind" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "mistake" TEXT NOT NULL,
    "seenIn" TEXT NOT NULL,
    "rule" TEXT NOT NULL,
    "repeatCount" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DesignLearning_pkey" PRIMARY KEY ("kind","number")
);

-- CreateIndex
CREATE UNIQUE INDEX "Document_sourcePath_key" ON "Document"("sourcePath");

-- CreateIndex
CREATE INDEX "Document_kind_date_idx" ON "Document"("kind", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Lesson_number_key" ON "Lesson"("number");

-- CreateIndex
CREATE UNIQUE INDEX "Story_number_key" ON "Story"("number");

-- CreateIndex
CREATE INDEX "StoryCheck_storyId_date_idx" ON "StoryCheck"("storyId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Chunk_documentId_idx_key" ON "Chunk"("documentId", "idx");

-- CreateIndex
CREATE INDEX "DsaProblem_lcNumber_idx" ON "DsaProblem"("lcNumber");

-- CreateIndex
CREATE UNIQUE INDEX "DsaProblem_week_slot_key" ON "DsaProblem"("week", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "DsaAttempt_problemId_n_key" ON "DsaAttempt"("problemId", "n");

-- CreateIndex
CREATE INDEX "ReviewCard_nextDue_idx" ON "ReviewCard"("nextDue");

-- CreateIndex
CREATE UNIQUE INDEX "CheckInTask_checkInId_task_key" ON "CheckInTask"("checkInId", "task");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentVersion_documentId_version_key" ON "DocumentVersion"("documentId", "version");

-- CreateIndex
CREATE INDEX "ChatMessage_sessionId_id_idx" ON "ChatMessage"("sessionId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "DesignProblem_kind_number_key" ON "DesignProblem"("kind", "number");

-- CreateIndex
CREATE UNIQUE INDEX "DesignSession_kind_number_key" ON "DesignSession"("kind", "number");

-- AddForeignKey
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonProblem" ADD CONSTRAINT "LessonProblem_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("documentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoryCheck" ADD CONSTRAINT "StoryCheck_storyId_fkey" FOREIGN KEY ("storyId") REFERENCES "Story"("documentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamMeeting" ADD CONSTRAINT "TeamMeeting_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chunk" ADD CONSTRAINT "Chunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DsaDay" ADD CONSTRAINT "DsaDay_week_fkey" FOREIGN KEY ("week") REFERENCES "DsaWeek"("week") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DsaProblem" ADD CONSTRAINT "DsaProblem_week_fkey" FOREIGN KEY ("week") REFERENCES "DsaWeek"("week") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DsaAttempt" ADD CONSTRAINT "DsaAttempt_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "DsaProblem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewResult" ADD CONSTRAINT "ReviewResult_cardCode_fkey" FOREIGN KEY ("cardCode") REFERENCES "ReviewCard"("code") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("documentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckInTask" ADD CONSTRAINT "CheckInTask_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "CheckIn"("lessonId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuizAnswer" ADD CONSTRAINT "QuizAnswer_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "CheckIn"("lessonId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentVersion" ADD CONSTRAINT "DocumentVersion_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DesignSession" ADD CONSTRAINT "DesignSession_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "DesignProblem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
