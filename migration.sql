DO $$ BEGIN
  CREATE TYPE "TuitionAuditAction" AS ENUM ('EDIT', 'DELETE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "Tuition" ADD COLUMN IF NOT EXISTS "deletedById" INTEGER;

CREATE TABLE IF NOT EXISTS "TuitionAuditLog" (
    "id" SERIAL NOT NULL,
    "tuitionId" INTEGER NOT NULL,
    "action" "TuitionAuditAction" NOT NULL,
    "userId" INTEGER,
    "fromPaymentMethod" "PaymentMethod",
    "toPaymentMethod" "PaymentMethod",
    "fromNote" TEXT,
    "toNote" TEXT,
    "amount" DECIMAL(65,30) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TuitionAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "TuitionAuditLog_tuitionId_idx" ON "TuitionAuditLog"("tuitionId");
CREATE INDEX IF NOT EXISTS "TuitionAuditLog_userId_idx" ON "TuitionAuditLog"("userId");
CREATE INDEX IF NOT EXISTS "TuitionAuditLog_createdAt_idx" ON "TuitionAuditLog"("createdAt");

DO $$ BEGIN
  ALTER TABLE "Tuition" ADD CONSTRAINT "Tuition_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "TuitionAuditLog" ADD CONSTRAINT "TuitionAuditLog_tuitionId_fkey" FOREIGN KEY ("tuitionId") REFERENCES "Tuition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "TuitionAuditLog" ADD CONSTRAINT "TuitionAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
