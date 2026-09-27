/*
  Warnings:

  - You are about to drop the column `abdomen` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `arm` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `chest` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `coachNote` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `hip` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `neck` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `thigh` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `updatedAt` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `waist` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `weight` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `wrist` on the `MemberEvaluation` table. All the data in the column will be lost.
  - You are about to drop the column `endDate` on the `MemberWorkoutPlan` table. All the data in the column will be lost.
  - You are about to drop the column `startDate` on the `MemberWorkoutPlan` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[memberId,tuitionPeriodId]` on the table `MemberEvaluation` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[memberId,tuitionPeriodId]` on the table `MemberWorkoutPlan` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `tuitionPeriodId` to the `MemberWorkoutPlan` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "MemberEvaluation" DROP COLUMN "abdomen",
DROP COLUMN "arm",
DROP COLUMN "chest",
DROP COLUMN "coachNote",
DROP COLUMN "createdAt",
DROP COLUMN "hip",
DROP COLUMN "neck",
DROP COLUMN "thigh",
DROP COLUMN "updatedAt",
DROP COLUMN "waist",
DROP COLUMN "weight",
DROP COLUMN "wrist";

-- AlterTable
ALTER TABLE "MemberWorkoutPlan" DROP COLUMN "endDate",
DROP COLUMN "startDate",
ADD COLUMN     "tuitionPeriodId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "WorkoutExercise" ADD COLUMN     "load" DOUBLE PRECISION,
ADD COLUMN     "muscleGroup" TEXT,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "reps" INTEGER,
ADD COLUMN     "restSeconds" INTEGER,
ADD COLUMN     "sets" INTEGER;

-- CreateTable
CREATE TABLE "MemberBodyMeasurement" (
    "id" SERIAL NOT NULL,
    "memberId" INTEGER NOT NULL,
    "tuitionPeriodId" INTEGER NOT NULL,
    "weight" DOUBLE PRECISION,
    "chest" DOUBLE PRECISION,
    "waist" DOUBLE PRECISION,
    "hip" DOUBLE PRECISION,
    "arm" DOUBLE PRECISION,
    "thigh" DOUBLE PRECISION,
    "neck" DOUBLE PRECISION,
    "note" TEXT,

    CONSTRAINT "MemberBodyMeasurement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberWorkoutDay" (
    "id" SERIAL NOT NULL,
    "memberPlanId" INTEGER NOT NULL,
    "dayNumber" INTEGER NOT NULL,

    CONSTRAINT "MemberWorkoutDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberWorkoutExercise" (
    "id" SERIAL NOT NULL,
    "dayId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "exerciseId" INTEGER,
    "name" TEXT NOT NULL,
    "muscleGroup" TEXT,
    "sets" INTEGER,
    "reps" INTEGER,
    "load" DOUBLE PRECISION,
    "restSeconds" INTEGER,
    "notes" TEXT,

    CONSTRAINT "MemberWorkoutExercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberNutritionPlan" (
    "id" SERIAL NOT NULL,
    "memberId" INTEGER NOT NULL,
    "tuitionPeriodId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberNutritionPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MemberBodyMeasurement_memberId_idx" ON "MemberBodyMeasurement"("memberId");

-- CreateIndex
CREATE INDEX "MemberBodyMeasurement_tuitionPeriodId_idx" ON "MemberBodyMeasurement"("tuitionPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberBodyMeasurement_memberId_tuitionPeriodId_key" ON "MemberBodyMeasurement"("memberId", "tuitionPeriodId");

-- CreateIndex
CREATE INDEX "MemberWorkoutDay_memberPlanId_idx" ON "MemberWorkoutDay"("memberPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberWorkoutDay_memberPlanId_dayNumber_key" ON "MemberWorkoutDay"("memberPlanId", "dayNumber");

-- CreateIndex
CREATE INDEX "MemberWorkoutExercise_dayId_idx" ON "MemberWorkoutExercise"("dayId");

-- CreateIndex
CREATE INDEX "MemberWorkoutExercise_exerciseId_idx" ON "MemberWorkoutExercise"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberWorkoutExercise_dayId_order_key" ON "MemberWorkoutExercise"("dayId", "order");

-- CreateIndex
CREATE INDEX "MemberNutritionPlan_memberId_idx" ON "MemberNutritionPlan"("memberId");

-- CreateIndex
CREATE INDEX "MemberNutritionPlan_tuitionPeriodId_idx" ON "MemberNutritionPlan"("tuitionPeriodId");

-- CreateIndex
CREATE INDEX "MemberNutritionPlan_isActive_idx" ON "MemberNutritionPlan"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "MemberNutritionPlan_memberId_tuitionPeriodId_key" ON "MemberNutritionPlan"("memberId", "tuitionPeriodId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberEvaluation_memberId_tuitionPeriodId_key" ON "MemberEvaluation"("memberId", "tuitionPeriodId");

-- CreateIndex
CREATE INDEX "MemberWorkoutPlan_tuitionPeriodId_idx" ON "MemberWorkoutPlan"("tuitionPeriodId");

-- CreateIndex
CREATE INDEX "MemberWorkoutPlan_classId_idx" ON "MemberWorkoutPlan"("classId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberWorkoutPlan_memberId_tuitionPeriodId_key" ON "MemberWorkoutPlan"("memberId", "tuitionPeriodId");

-- CreateIndex
CREATE INDEX "WorkoutPlanTemplate_classId_idx" ON "WorkoutPlanTemplate"("classId");

-- AddForeignKey
ALTER TABLE "MemberBodyMeasurement" ADD CONSTRAINT "MemberBodyMeasurement_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberBodyMeasurement" ADD CONSTRAINT "MemberBodyMeasurement_tuitionPeriodId_fkey" FOREIGN KEY ("tuitionPeriodId") REFERENCES "TuitionPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutPlan" ADD CONSTRAINT "MemberWorkoutPlan_tuitionPeriodId_fkey" FOREIGN KEY ("tuitionPeriodId") REFERENCES "TuitionPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutDay" ADD CONSTRAINT "MemberWorkoutDay_memberPlanId_fkey" FOREIGN KEY ("memberPlanId") REFERENCES "MemberWorkoutPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutExercise" ADD CONSTRAINT "MemberWorkoutExercise_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "MemberWorkoutDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutExercise" ADD CONSTRAINT "MemberWorkoutExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "WorkoutExercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberNutritionPlan" ADD CONSTRAINT "MemberNutritionPlan_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberNutritionPlan" ADD CONSTRAINT "MemberNutritionPlan_tuitionPeriodId_fkey" FOREIGN KEY ("tuitionPeriodId") REFERENCES "TuitionPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;
