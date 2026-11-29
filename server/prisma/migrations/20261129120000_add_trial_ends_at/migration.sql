-- Free Plus trial: every account gets 14 days of Plus.
-- The default also fills existing rows, so current users get 14 days from the release.
ALTER TABLE "User" ADD COLUMN "trialEndsAt" TIMESTAMP(3) DEFAULT (now() + '14 days'::interval);
