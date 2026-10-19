-- ردپای مالی پرداخت‌ها: حذف‌کننده + لاگ ویرایش/حذف
-- فقط ستون و جدول جدید اضافه می‌کند؛ به داده‌های فعلی دست نمی‌زند.

-- CreateEnum
CREATE TYPE "TuitionAuditAction" AS ENUM ('EDIT', 'DELETE');

-- AlterTable
ALTER TABLE "Tuition" ADD COLUMN "deletedById" INTEGER;

-- CreateTable
CREATE TABLE "TuitionAuditLog" (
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

-- CreateIndex
CREATE INDEX "TuitionAuditLog_tuitionId_idx" ON "TuitionAuditLog"("tuitionId");
CREATE INDEX "TuitionAuditLog_userId_idx" ON "TuitionAuditLog"("userId");
CREATE INDEX "TuitionAuditLog_createdAt_idx" ON "TuitionAuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "Tuition" ADD CONSTRAINT "Tuition_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TuitionAuditLog" ADD CONSTRAINT "TuitionAuditLog_tuitionId_fkey" FOREIGN KEY ("tuitionId") REFERENCES "Tuition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TuitionAuditLog" ADD CONSTRAINT "TuitionAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
