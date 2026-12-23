-- AlterTable
ALTER TABLE "ReminderDevice" ADD COLUMN     "answered" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "focus" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "DailyTask" ADD COLUMN     "partSeconds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "spentSeconds" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "TaskFocus" (
    "userId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "deviceId" TEXT,
    "phase" TEXT NOT NULL,
    "part" INTEGER NOT NULL,
    "planSeconds" INTEGER NOT NULL,
    "doneSeconds" INTEGER NOT NULL DEFAULT 0,
    "runningSince" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "signalled" BOOLEAN NOT NULL DEFAULT false,
    "rev" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskFocus_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "TaskFocus_taskId_key" ON "TaskFocus"("taskId");

-- CreateIndex
CREATE INDEX "TaskFocus_endsAt_idx" ON "TaskFocus"("endsAt");

-- AddForeignKey
ALTER TABLE "TaskFocus" ADD CONSTRAINT "TaskFocus_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskFocus" ADD CONSTRAINT "TaskFocus_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "DailyTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

