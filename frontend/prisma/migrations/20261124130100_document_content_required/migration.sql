-- Step 2: every body is in the database now; the file name column goes.
-- Fails (and changes nothing) if a row still has no content: run `pnpm db:bodies-to-db` first.
ALTER TABLE "Document" ALTER COLUMN "content" SET NOT NULL;
ALTER TABLE "Document" DROP COLUMN "contentPath";
