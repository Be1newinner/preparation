-- CreateTable
CREATE TABLE "PageAnnotation" (
    "id" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "prefix" TEXT NOT NULL DEFAULT '',
    "suffix" TEXT NOT NULL DEFAULT '',
    "sessionId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PageAnnotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnotationEntry" (
    "id" SERIAL NOT NULL,
    "annotationId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnotationEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PageAnnotation_sessionId_key" ON "PageAnnotation"("sessionId");

-- CreateIndex
CREATE INDEX "PageAnnotation_scopeKey_idx" ON "PageAnnotation"("scopeKey");

-- CreateIndex
CREATE INDEX "AnnotationEntry_annotationId_id_idx" ON "AnnotationEntry"("annotationId", "id");

-- AddForeignKey
ALTER TABLE "PageAnnotation" ADD CONSTRAINT "PageAnnotation_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnotationEntry" ADD CONSTRAINT "AnnotationEntry_annotationId_fkey" FOREIGN KEY ("annotationId") REFERENCES "PageAnnotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
