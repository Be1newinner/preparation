-- Stories and backlog ideas belong to one of two design rounds:
-- hld = backend high-level design, fsd = frontend system design.
ALTER TABLE "Story" ADD COLUMN "track" TEXT NOT NULL DEFAULT 'hld';
ALTER TABLE "StoryIdea" ADD COLUMN "track" TEXT NOT NULL DEFAULT 'hld';

UPDATE "Story" SET "track" = 'fsd' WHERE "category" LIKE 'Frontend%';
UPDATE "StoryIdea" SET "track" = 'fsd' WHERE "topic" LIKE 'Frontend%';
