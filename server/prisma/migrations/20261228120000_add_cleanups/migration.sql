-- CreateTable
CREATE TABLE "Cleanup" (
    "id" TEXT NOT NULL,
    "fromDate" TIMESTAMP(3) NOT NULL,
    "toDate" TIMESTAMP(3) NOT NULL,
    "data" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Cleanup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Cleanup_userId_createdAt_idx" ON "Cleanup"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Cleanup_expiresAt_idx" ON "Cleanup"("expiresAt");

-- AddForeignKey
ALTER TABLE "Cleanup" ADD CONSTRAINT "Cleanup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
