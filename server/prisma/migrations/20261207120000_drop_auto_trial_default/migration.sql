-- Stop giving new accounts the automatic 14-day Plus trial.
-- Existing values stay, so trials that are already running end on their own date.
ALTER TABLE "User" ALTER COLUMN "trialEndsAt" DROP DEFAULT;
