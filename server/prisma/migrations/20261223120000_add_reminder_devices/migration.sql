-- CreateTable
CREATE TABLE "ReminderSchedule" (
    "userId" TEXT NOT NULL,
    "diaryAt" TEXT NOT NULL DEFAULT '21:00',
    "waterFrom" TEXT NOT NULL DEFAULT '09:00',
    "waterTo" TEXT NOT NULL DEFAULT '21:00',
    "waterEvery" INTEGER NOT NULL DEFAULT 120,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReminderSchedule_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "ReminderDevice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'web',
    "water" BOOLEAN NOT NULL DEFAULT false,
    "diary" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "sessionId" TEXT,
    "pushEndpoint" TEXT,
    "pushP256dh" TEXT,
    "pushAuth" TEXT,
    "lastWaterKey" TEXT,
    "lastDiaryKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReminderDevice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReminderDevice_pushEndpoint_key" ON "ReminderDevice"("pushEndpoint");

-- CreateIndex
CREATE UNIQUE INDEX "ReminderDevice_userId_deviceId_key" ON "ReminderDevice"("userId", "deviceId");

-- AddForeignKey
ALTER TABLE "ReminderSchedule" ADD CONSTRAINT "ReminderSchedule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderDevice" ADD CONSTRAINT "ReminderDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

