-- Expected time to finish, and the time the last successful solve took (minutes)
ALTER TABLE "DsaProblem" ADD COLUMN "expectedMinutes" INTEGER NOT NULL DEFAULT 20, ADD COLUMN "timeTakenMinutes" INTEGER;
ALTER TABLE "DesignProblem" ADD COLUMN "expectedMinutes" INTEGER NOT NULL DEFAULT 45, ADD COLUMN "timeTakenMinutes" INTEGER;
ALTER TABLE "Story" ADD COLUMN "expectedMinutes" INTEGER NOT NULL DEFAULT 45, ADD COLUMN "timeTakenMinutes" INTEGER;

-- Starting values; the same rules as lib/problem-time.ts
UPDATE "DsaProblem" SET "expectedMinutes" = CASE "level" WHEN 'Easy' THEN 15 WHEN 'Hard' THEN 30 ELSE 20 END;
UPDATE "DesignProblem" SET "expectedMinutes" = CASE
  WHEN "track" = 'frontend' THEN CASE "tier" WHEN 'warm-up' THEN 30 WHEN 'stretch' THEN 90 ELSE 60 END
  ELSE CASE "tier" WHEN 'warm-up' THEN 45 WHEN 'stretch' THEN 120 ELSE 90 END
END WHERE "kind" = 'lld';
