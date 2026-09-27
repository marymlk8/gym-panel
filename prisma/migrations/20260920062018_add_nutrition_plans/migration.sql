/*
  Warnings:

  - Added the required column `coachId` to the `MemberNutritionPlan` table without a default value. This is not possible if the table is not empty.
  - Added the required column `templateId` to the `MemberNutritionPlan` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "NutritionPlanDuration" AS ENUM ('WEEKLY', 'THIRTY_DAYS');

-- CreateEnum
CREATE TYPE "NutritionMealType" AS ENUM ('BREAKFAST', 'SNACK_1', 'LUNCH', 'SNACK_2', 'DINNER', 'SUPPLEMENTS');

-- AlterTable
ALTER TABLE "MemberNutritionPlan" ADD COLUMN     "coachId" INTEGER NOT NULL,
ADD COLUMN     "templateId" INTEGER NOT NULL;

-- CreateTable
CREATE TABLE "NutritionPlanTemplate" (
    "id" SERIAL NOT NULL,
    "coachId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "duration" "NutritionPlanDuration" NOT NULL DEFAULT 'WEEKLY',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NutritionPlanTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NutritionPlanDay" (
    "id" SERIAL NOT NULL,
    "templateId" INTEGER NOT NULL,
    "dayNumber" INTEGER NOT NULL,

    CONSTRAINT "NutritionPlanDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NutritionMeal" (
    "id" SERIAL NOT NULL,
    "dayId" INTEGER NOT NULL,
    "type" "NutritionMealType" NOT NULL,
    "order" INTEGER NOT NULL,
    "note" TEXT,

    CONSTRAINT "NutritionMeal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NutritionMealItem" (
    "id" SERIAL NOT NULL,
    "mealId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "NutritionMealItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberNutritionDay" (
    "id" SERIAL NOT NULL,
    "memberPlanId" INTEGER NOT NULL,
    "dayNumber" INTEGER NOT NULL,

    CONSTRAINT "MemberNutritionDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberNutritionMeal" (
    "id" SERIAL NOT NULL,
    "dayId" INTEGER NOT NULL,
    "type" "NutritionMealType" NOT NULL,
    "order" INTEGER NOT NULL,
    "note" TEXT,

    CONSTRAINT "MemberNutritionMeal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberNutritionMealItem" (
    "id" SERIAL NOT NULL,
    "mealId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "MemberNutritionMealItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "NutritionPlanTemplate_coachId_idx" ON "NutritionPlanTemplate"("coachId");

-- CreateIndex
CREATE INDEX "NutritionPlanTemplate_isActive_idx" ON "NutritionPlanTemplate"("isActive");

-- CreateIndex
CREATE INDEX "NutritionPlanTemplate_duration_idx" ON "NutritionPlanTemplate"("duration");

-- CreateIndex
CREATE INDEX "NutritionPlanDay_templateId_idx" ON "NutritionPlanDay"("templateId");

-- CreateIndex
CREATE UNIQUE INDEX "NutritionPlanDay_templateId_dayNumber_key" ON "NutritionPlanDay"("templateId", "dayNumber");

-- CreateIndex
CREATE INDEX "NutritionMeal_dayId_idx" ON "NutritionMeal"("dayId");

-- CreateIndex
CREATE INDEX "NutritionMeal_type_idx" ON "NutritionMeal"("type");

-- CreateIndex
CREATE UNIQUE INDEX "NutritionMeal_dayId_order_key" ON "NutritionMeal"("dayId", "order");

-- CreateIndex
CREATE INDEX "NutritionMealItem_mealId_idx" ON "NutritionMealItem"("mealId");

-- CreateIndex
CREATE UNIQUE INDEX "NutritionMealItem_mealId_order_key" ON "NutritionMealItem"("mealId", "order");

-- CreateIndex
CREATE INDEX "MemberNutritionDay_memberPlanId_idx" ON "MemberNutritionDay"("memberPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberNutritionDay_memberPlanId_dayNumber_key" ON "MemberNutritionDay"("memberPlanId", "dayNumber");

-- CreateIndex
CREATE INDEX "MemberNutritionMeal_dayId_idx" ON "MemberNutritionMeal"("dayId");

-- CreateIndex
CREATE INDEX "MemberNutritionMeal_type_idx" ON "MemberNutritionMeal"("type");

-- CreateIndex
CREATE UNIQUE INDEX "MemberNutritionMeal_dayId_order_key" ON "MemberNutritionMeal"("dayId", "order");

-- CreateIndex
CREATE INDEX "MemberNutritionMealItem_mealId_idx" ON "MemberNutritionMealItem"("mealId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberNutritionMealItem_mealId_order_key" ON "MemberNutritionMealItem"("mealId", "order");

-- CreateIndex
CREATE INDEX "MemberNutritionPlan_templateId_idx" ON "MemberNutritionPlan"("templateId");

-- CreateIndex
CREATE INDEX "MemberNutritionPlan_coachId_idx" ON "MemberNutritionPlan"("coachId");

-- AddForeignKey
ALTER TABLE "NutritionPlanTemplate" ADD CONSTRAINT "NutritionPlanTemplate_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NutritionPlanDay" ADD CONSTRAINT "NutritionPlanDay_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "NutritionPlanTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NutritionMeal" ADD CONSTRAINT "NutritionMeal_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "NutritionPlanDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NutritionMealItem" ADD CONSTRAINT "NutritionMealItem_mealId_fkey" FOREIGN KEY ("mealId") REFERENCES "NutritionMeal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberNutritionPlan" ADD CONSTRAINT "MemberNutritionPlan_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "NutritionPlanTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberNutritionPlan" ADD CONSTRAINT "MemberNutritionPlan_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberNutritionDay" ADD CONSTRAINT "MemberNutritionDay_memberPlanId_fkey" FOREIGN KEY ("memberPlanId") REFERENCES "MemberNutritionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberNutritionMeal" ADD CONSTRAINT "MemberNutritionMeal_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "MemberNutritionDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberNutritionMealItem" ADD CONSTRAINT "MemberNutritionMealItem_mealId_fkey" FOREIGN KEY ("mealId") REFERENCES "MemberNutritionMeal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
