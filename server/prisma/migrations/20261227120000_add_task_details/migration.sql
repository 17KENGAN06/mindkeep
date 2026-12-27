-- AlterTable
ALTER TABLE "DailyTask" ADD COLUMN     "details" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "steps" JSONB NOT NULL DEFAULT '[]';

