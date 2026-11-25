-- Step 1 of moving document bodies from files (db/jsons/<id>.<format>) into the database.
-- Then run `pnpm db:bodies-to-db` (fills "content" from the files), then step 2 makes it required.
ALTER TABLE "Document" ADD COLUMN "content" TEXT;
ALTER TABLE "Document" ALTER COLUMN "contentPath" DROP NOT NULL;
