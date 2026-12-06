-- Step counts: steps counted by the phone and steps added by hand.
-- Additive only: a nullable column and a column with a default; existing rows keep their tick.
ALTER TABLE "StepsDay" ADD COLUMN "deviceCount" INTEGER;
ALTER TABLE "StepsDay" ADD COLUMN "extraSteps" INTEGER NOT NULL DEFAULT 0;
