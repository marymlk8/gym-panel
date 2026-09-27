/*
  Warnings:

  - Added the required column `name` to the `NutritionMealItem` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "NutritionMealItem" ADD COLUMN     "name" TEXT NOT NULL,
ALTER COLUMN "foodId" DROP NOT NULL,
ALTER COLUMN "unit" DROP NOT NULL,
ALTER COLUMN "quantity" SET DATA TYPE TEXT;
