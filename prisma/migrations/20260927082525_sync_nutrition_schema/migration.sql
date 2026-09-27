/*
  Warnings:

  - The values [PROTEIN,CARB,FAT] on the enum `NutritionFoodCategory` will be removed. If these variants are still used in the database, this will fail.
  - Added the required column `foodId` to the `MemberNutritionMealItem` table without a default value. This is not possible if the table is not empty.
  - Added the required column `unit` to the `MemberNutritionMealItem` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `quantity` on the `MemberNutritionMealItem` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Added the required column `unit` to the `NutritionMealItem` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `quantity` on the `NutritionMealItem` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "NutritionBaseUnit" AS ENUM ('GRAM', 'ML');

-- CreateEnum
CREATE TYPE "NutritionServingUnit" AS ENUM ('GRAM', 'ML', 'PIECE', 'TABLESPOON', 'TEASPOON', 'GLASS', 'CUP');

-- AlterEnum
BEGIN;
CREATE TYPE "NutritionFoodCategory_new" AS ENUM ('MEAT', 'EGGS', 'SEAFOOD', 'DAIRY', 'GRAINS', 'LEGUMES', 'NUTS_SEEDS', 'VEGETABLE', 'FRUIT', 'DRIED_FRUIT', 'FAT_OIL', 'BEVERAGE', 'CONDIMENT', 'SWEET', 'DISH', 'SUPPLEMENT', 'OTHER');
ALTER TABLE "public"."NutritionFood" ALTER COLUMN "category" DROP DEFAULT;
ALTER TABLE "NutritionFood" ALTER COLUMN "category" TYPE "NutritionFoodCategory_new" USING ("category"::text::"NutritionFoodCategory_new");
ALTER TYPE "NutritionFoodCategory" RENAME TO "NutritionFoodCategory_old";
ALTER TYPE "NutritionFoodCategory_new" RENAME TO "NutritionFoodCategory";
DROP TYPE "public"."NutritionFoodCategory_old";
ALTER TABLE "NutritionFood" ALTER COLUMN "category" SET DEFAULT 'OTHER';
COMMIT;

-- AlterTable
ALTER TABLE "MemberNutritionMealItem" ADD COLUMN     "foodId" INTEGER NOT NULL,
ADD COLUMN     "unit" "NutritionServingUnit" NOT NULL,
DROP COLUMN "quantity",
ADD COLUMN     "quantity" DOUBLE PRECISION NOT NULL;

-- AlterTable
ALTER TABLE "NutritionFood" ADD COLUMN     "baseUnit" "NutritionBaseUnit" NOT NULL DEFAULT 'GRAM',
ADD COLUMN     "calories" DOUBLE PRECISION,
ADD COLUMN     "carbs" DOUBLE PRECISION,
ADD COLUMN     "fat" DOUBLE PRECISION,
ADD COLUMN     "fiber" DOUBLE PRECISION,
ADD COLUMN     "protein" DOUBLE PRECISION,
ADD COLUMN     "servingBaseAmount" DOUBLE PRECISION NOT NULL DEFAULT 1,
ADD COLUMN     "servingUnit" "NutritionServingUnit" NOT NULL DEFAULT 'GRAM';

-- AlterTable
ALTER TABLE "NutritionMealItem" ADD COLUMN     "unit" "NutritionServingUnit" NOT NULL,
DROP COLUMN "quantity",
ADD COLUMN     "quantity" DOUBLE PRECISION NOT NULL;

-- CreateIndex
CREATE INDEX "MemberNutritionMealItem_foodId_idx" ON "MemberNutritionMealItem"("foodId");

-- AddForeignKey
ALTER TABLE "MemberNutritionMealItem" ADD CONSTRAINT "MemberNutritionMealItem_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "NutritionFood"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
