-- AlterTable
ALTER TABLE "User" ADD COLUMN     "lastSeenAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ReminderDevice" ADD COLUMN     "back" BOOLEAN,
ADD COLUMN     "lastBackKey" TEXT;
