-- CreateTable
CREATE TABLE "Concept" (
    "id" SERIAL NOT NULL,
    "track" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "group" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "bodyMd" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Concept_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConceptQuestion" (
    "id" SERIAL NOT NULL,
    "conceptId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "answerMd" TEXT NOT NULL,

    CONSTRAINT "ConceptQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Concept_track_slug_key" ON "Concept"("track", "slug");

-- CreateIndex
CREATE INDEX "Concept_track_position_idx" ON "Concept"("track", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ConceptQuestion_conceptId_position_key" ON "ConceptQuestion"("conceptId", "position");

-- AddForeignKey
ALTER TABLE "ConceptQuestion" ADD CONSTRAINT "ConceptQuestion_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "Concept"("id") ON DELETE CASCADE ON UPDATE CASCADE;
