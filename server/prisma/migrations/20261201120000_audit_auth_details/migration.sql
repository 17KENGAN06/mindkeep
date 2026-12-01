-- Sign-in log details: more event types and why/where a sign-in or sign-up failed.
-- Additive only: new enum values and nullable columns; existing rows stay as they are.
ALTER TYPE "AdminAuditAction" ADD VALUE 'LOGIN_CODE_SENT';
ALTER TYPE "AdminAuditAction" ADD VALUE 'REGISTER_STARTED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'REGISTER_COMPLETED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'REGISTER_FAILED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'GOOGLE_STARTED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'GOOGLE_LOGIN_FAILED';
ALTER TYPE "AdminAuditAction" ADD VALUE 'APPLE_LOGIN';
ALTER TYPE "AdminAuditAction" ADD VALUE 'APPLE_LOGIN_FAILED';

ALTER TABLE "AdminAuditEvent" ADD COLUMN "reason" TEXT;
ALTER TABLE "AdminAuditEvent" ADD COLUMN "client" TEXT;
ALTER TABLE "AdminAuditEvent" ADD COLUMN "emailDomain" TEXT;
