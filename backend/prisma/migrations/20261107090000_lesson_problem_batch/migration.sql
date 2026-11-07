-- A lesson's problems come in sets: 1 = the lesson's own, 2+ = the next plan day's, pulled in once a set is solved
ALTER TABLE "LessonProblem" ADD COLUMN "batch" INTEGER NOT NULL DEFAULT 1;
