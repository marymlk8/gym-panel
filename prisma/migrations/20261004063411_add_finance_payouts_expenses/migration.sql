-- CreateEnum
CREATE TYPE "OutflowMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CARD_TO_CARD', 'POS', 'CHEQUE');

-- CreateEnum
CREATE TYPE "ExpenseCategory" AS ENUM ('RENT', 'UTILITIES', 'MAINTENANCE', 'EQUIPMENT', 'SALARY', 'SUPPLIES', 'MARKETING', 'TAX_AND_LEGAL', 'OTHER');

-- CreateTable
CREATE TABLE "CoachPayout" (
    "id" SERIAL NOT NULL,
    "coachId" INTEGER NOT NULL,
    "amount" DECIMAL(12,0) NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentMethod" "OutflowMethod" NOT NULL DEFAULT 'CASH',
    "referenceCode" TEXT,
    "note" TEXT,
    "createdById" INTEGER,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CoachPayout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "category" "ExpenseCategory" NOT NULL DEFAULT 'OTHER',
    "amount" DECIMAL(12,0) NOT NULL,
    "expenseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentMethod" "OutflowMethod" NOT NULL DEFAULT 'CASH',
    "receiptUrl" TEXT,
    "note" TEXT,
    "createdById" INTEGER,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CoachPayout_coachId_paidAt_idx" ON "CoachPayout"("coachId", "paidAt");

-- CreateIndex
CREATE INDEX "CoachPayout_paidAt_idx" ON "CoachPayout"("paidAt");

-- CreateIndex
CREATE INDEX "CoachPayout_deletedAt_idx" ON "CoachPayout"("deletedAt");

-- CreateIndex
CREATE INDEX "Expense_category_idx" ON "Expense"("category");

-- CreateIndex
CREATE INDEX "Expense_expenseDate_idx" ON "Expense"("expenseDate");

-- CreateIndex
CREATE INDEX "Expense_deletedAt_idx" ON "Expense"("deletedAt");

-- AddForeignKey
ALTER TABLE "CoachPayout" ADD CONSTRAINT "CoachPayout_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoachPayout" ADD CONSTRAINT "CoachPayout_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
