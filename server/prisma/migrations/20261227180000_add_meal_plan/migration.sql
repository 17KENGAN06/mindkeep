-- CreateTable
CREATE TABLE "MealPlan" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL DEFAULT 'week',
    "startDate" TIMESTAMP(3),
    "calorieGoal" INTEGER NOT NULL DEFAULT 0,
    "wishes" TEXT NOT NULL DEFAULT '',
    "days" JSONB NOT NULL DEFAULT '[]',
    "buildCount" INTEGER NOT NULL DEFAULT 0,
    "buildWeekStart" TIMESTAMP(3),
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MealPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MealPlan_userId_key" ON "MealPlan"("userId");

-- AddForeignKey
ALTER TABLE "MealPlan" ADD CONSTRAINT "MealPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

