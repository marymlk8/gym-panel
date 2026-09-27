/*
  Warnings:

  - The `muscleGroup` column on the `MemberWorkoutExercise` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - You are about to drop the column `name` on the `NutritionMealItem` table. All the data in the column will be lost.
  - The `muscleGroup` column on the `WorkoutExercise` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `foodId` to the `NutritionMealItem` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "MuscleGroup" AS ENUM ('CHEST', 'BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'ABS', 'LEGS', 'GLUTES', 'CALVES', 'CARDIO', 'FULL_BODY', 'OTHER');

-- CreateEnum
CREATE TYPE "ExerciseLinkType" AS ENUM ('SUPERSET', 'DROPSET');

-- CreateEnum
CREATE TYPE "NutritionFoodCategory" AS ENUM ('PROTEIN', 'CARB', 'FAT', 'VEGETABLE', 'FRUIT', 'DAIRY', 'SUPPLEMENT', 'OTHER');

-- DropForeignKey
ALTER TABLE "public"."TuitionPeriod" DROP CONSTRAINT "TuitionPeriod_tuitionId_fkey";

-- AlterTable
ALTER TABLE "MemberWorkoutExercise" ADD COLUMN     "intensityPercent" DOUBLE PRECISION,
ADD COLUMN     "libraryExerciseId" INTEGER,
ADD COLUMN     "linkGroup" TEXT,
ADD COLUMN     "linkType" "ExerciseLinkType",
ADD COLUMN     "rpe" DOUBLE PRECISION,
DROP COLUMN "muscleGroup",
ADD COLUMN     "muscleGroup" "MuscleGroup";

-- AlterTable
ALTER TABLE "NutritionMealItem" DROP COLUMN "name",
ADD COLUMN     "foodId" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "TuitionPeriod" ALTER COLUMN "tuitionId" DROP NOT NULL,
ALTER COLUMN "isActive" SET DEFAULT false;

-- AlterTable
ALTER TABLE "WorkoutExercise" ADD COLUMN     "exerciseId" INTEGER,
ADD COLUMN     "intensityPercent" DOUBLE PRECISION,
ADD COLUMN     "linkGroup" TEXT,
ADD COLUMN     "linkType" "ExerciseLinkType",
ADD COLUMN     "rpe" DOUBLE PRECISION,
DROP COLUMN "muscleGroup",
ADD COLUMN     "muscleGroup" "MuscleGroup";

-- CreateTable
CREATE TABLE "Exercise" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "muscleGroup" "MuscleGroup" NOT NULL DEFAULT 'OTHER',
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TuitionPeriodExtension" (
    "id" SERIAL NOT NULL,
    "tuitionPeriodId" INTEGER NOT NULL,
    "days" INTEGER NOT NULL,
    "previousEndDate" TIMESTAMP(3) NOT NULL,
    "newEndDate" TIMESTAMP(3) NOT NULL,
    "remainingSessions" INTEGER NOT NULL,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TuitionPeriodExtension_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NutritionFood" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "category" "NutritionFoodCategory" NOT NULL DEFAULT 'OTHER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isApproved" BOOLEAN NOT NULL DEFAULT true,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NutritionFood_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Exercise_name_key" ON "Exercise"("name");

-- CreateIndex
CREATE INDEX "Exercise_muscleGroup_idx" ON "Exercise"("muscleGroup");

-- CreateIndex
CREATE INDEX "Exercise_name_idx" ON "Exercise"("name");

-- CreateIndex
CREATE INDEX "TuitionPeriodExtension_tuitionPeriodId_idx" ON "TuitionPeriodExtension"("tuitionPeriodId");

-- CreateIndex
CREATE INDEX "TuitionPeriodExtension_createdById_idx" ON "TuitionPeriodExtension"("createdById");

-- CreateIndex
CREATE INDEX "TuitionPeriodExtension_createdAt_idx" ON "TuitionPeriodExtension"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "NutritionFood_name_key" ON "NutritionFood"("name");

-- CreateIndex
CREATE INDEX "NutritionFood_isActive_idx" ON "NutritionFood"("isActive");

-- CreateIndex
CREATE INDEX "NutritionFood_isApproved_idx" ON "NutritionFood"("isApproved");

-- CreateIndex
CREATE INDEX "NutritionFood_category_idx" ON "NutritionFood"("category");

-- CreateIndex
CREATE INDEX "NutritionFood_name_idx" ON "NutritionFood"("name");

-- CreateIndex
CREATE INDEX "MemberWorkoutExercise_libraryExerciseId_idx" ON "MemberWorkoutExercise"("libraryExerciseId");

-- CreateIndex
CREATE INDEX "MemberWorkoutExercise_linkGroup_idx" ON "MemberWorkoutExercise"("linkGroup");

-- CreateIndex
CREATE INDEX "NutritionMealItem_foodId_idx" ON "NutritionMealItem"("foodId");

-- CreateIndex
CREATE INDEX "WorkoutExercise_exerciseId_idx" ON "WorkoutExercise"("exerciseId");

-- CreateIndex
CREATE INDEX "WorkoutExercise_linkGroup_idx" ON "WorkoutExercise"("linkGroup");

-- AddForeignKey
ALTER TABLE "TuitionPeriod" ADD CONSTRAINT "TuitionPeriod_tuitionId_fkey" FOREIGN KEY ("tuitionId") REFERENCES "Tuition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutExercise" ADD CONSTRAINT "WorkoutExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutExercise" ADD CONSTRAINT "MemberWorkoutExercise_libraryExerciseId_fkey" FOREIGN KEY ("libraryExerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NutritionMealItem" ADD CONSTRAINT "NutritionMealItem_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "NutritionFood"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionPeriodExtension" ADD CONSTRAINT "TuitionPeriodExtension_tuitionPeriodId_fkey" FOREIGN KEY ("tuitionPeriodId") REFERENCES "TuitionPeriod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionPeriodExtension" ADD CONSTRAINT "TuitionPeriodExtension_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NutritionFood" ADD CONSTRAINT "NutritionFood_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
