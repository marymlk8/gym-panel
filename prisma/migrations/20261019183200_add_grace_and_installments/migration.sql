-- AlterTable
ALTER TABLE "Tuition" ADD COLUMN     "installmentNo" INTEGER,
ADD COLUMN     "installmentPlanId" INTEGER;

-- AlterTable
ALTER TABLE "TuitionPeriod" ADD COLUMN     "graceUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TuitionPeriodGrace" (
    "id" SERIAL NOT NULL,
    "tuitionPeriodId" INTEGER NOT NULL,
    "days" INTEGER NOT NULL,
    "graceUntil" TIMESTAMP(3) NOT NULL,
    "settledAt" TIMESTAMP(3),
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TuitionPeriodGrace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TuitionInstallmentPlan" (
    "id" SERIAL NOT NULL,
    "memberId" INTEGER NOT NULL,
    "classId" INTEGER NOT NULL,
    "coachId" INTEGER NOT NULL,
    "tuitionPeriodId" INTEGER,
    "totalAmount" DECIMAL(12,0) NOT NULL,
    "secondAmount" DECIMAL(12,0) NOT NULL,
    "secondCoachShare" DECIMAL(12,0) NOT NULL,
    "secondSharePercent" DECIMAL(5,2),
    "secondDiscountAmount" DECIMAL(12,0) NOT NULL DEFAULT 0,
    "secondDiscountCoachAmount" DECIMAL(12,0) NOT NULL DEFAULT 0,
    "discountCodeId" INTEGER,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "settledAt" TIMESTAMP(3),
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TuitionInstallmentPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TuitionPeriodGrace_tuitionPeriodId_idx" ON "TuitionPeriodGrace"("tuitionPeriodId");

-- CreateIndex
CREATE INDEX "TuitionInstallmentPlan_memberId_classId_status_idx" ON "TuitionInstallmentPlan"("memberId", "classId", "status");

-- CreateIndex
CREATE INDEX "TuitionInstallmentPlan_status_dueDate_idx" ON "TuitionInstallmentPlan"("status", "dueDate");

-- CreateIndex
CREATE INDEX "TuitionInstallmentPlan_tuitionPeriodId_idx" ON "TuitionInstallmentPlan"("tuitionPeriodId");

-- CreateIndex
CREATE INDEX "Tuition_installmentPlanId_idx" ON "Tuition"("installmentPlanId");

-- AddForeignKey
ALTER TABLE "Tuition" ADD CONSTRAINT "Tuition_installmentPlanId_fkey" FOREIGN KEY ("installmentPlanId") REFERENCES "TuitionInstallmentPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionPeriodGrace" ADD CONSTRAINT "TuitionPeriodGrace_tuitionPeriodId_fkey" FOREIGN KEY ("tuitionPeriodId") REFERENCES "TuitionPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionPeriodGrace" ADD CONSTRAINT "TuitionPeriodGrace_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionInstallmentPlan" ADD CONSTRAINT "TuitionInstallmentPlan_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionInstallmentPlan" ADD CONSTRAINT "TuitionInstallmentPlan_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionInstallmentPlan" ADD CONSTRAINT "TuitionInstallmentPlan_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionInstallmentPlan" ADD CONSTRAINT "TuitionInstallmentPlan_tuitionPeriodId_fkey" FOREIGN KEY ("tuitionPeriodId") REFERENCES "TuitionPeriod"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionInstallmentPlan" ADD CONSTRAINT "TuitionInstallmentPlan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
