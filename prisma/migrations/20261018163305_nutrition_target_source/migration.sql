/*
  Warnings:

  - You are about to drop the column `isFree` on the `NutritionPlanTemplate` table. All the data in the column will be lost.
  - You are about to drop the column `price` on the `NutritionPlanTemplate` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "public"."MemberNutritionPlan" DROP CONSTRAINT "MemberNutritionPlan_templateId_fkey";

-- AlterTable
ALTER TABLE "MemberNutritionPlan" ADD COLUMN     "targetSetAt" TIMESTAMP(3),
ADD COLUMN     "targetSource" TEXT,
ALTER COLUMN "templateId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "NutritionPlanTemplate" DROP COLUMN "isFree",
DROP COLUMN "price";

-- AddForeignKey
ALTER TABLE "MemberNutritionPlan" ADD CONSTRAINT "MemberNutritionPlan_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "NutritionPlanTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
