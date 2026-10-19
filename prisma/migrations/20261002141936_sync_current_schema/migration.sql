/*
  Warnings:

  - You are about to drop the column `planSharePercent` on the `Coach` table. All the data in the column will be lost.
  - You are about to drop the column `tuitionSharePercent` on the `Coach` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "ClubShareType" AS ENUM ('PERCENT', 'FIXED');

-- AlterTable
ALTER TABLE "Coach" DROP COLUMN "planSharePercent",
DROP COLUMN "tuitionSharePercent",
ADD COLUMN     "classShareType" "ClubShareType",
ADD COLUMN     "classShareValue" DECIMAL(65,30),
ADD COLUMN     "planShareType" "ClubShareType",
ADD COLUMN     "planShareValue" DECIMAL(65,30);

-- AlterTable
ALTER TABLE "DiscountCode" ADD COLUMN     "coachId" INTEGER;

-- AlterTable
ALTER TABLE "MemberBodyMeasurement" ADD COLUMN     "activityLevel" TEXT,
ADD COLUMN     "bmr" DOUBLE PRECISION,
ADD COLUMN     "calculatedAt" TIMESTAMP(3),
ADD COLUMN     "goalType" TEXT,
ADD COLUMN     "targetCalories" DOUBLE PRECISION,
ADD COLUMN     "tdee" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "ClubSetting" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "classShareType" "ClubShareType",
    "classShareValue" DECIMAL(65,30),
    "planShareType" "ClubShareType",
    "planShareValue" DECIMAL(65,30),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DiscountCode_coachId_idx" ON "DiscountCode"("coachId");

-- AddForeignKey
ALTER TABLE "DiscountCode" ADD CONSTRAINT "DiscountCode_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE SET NULL ON UPDATE CASCADE;
