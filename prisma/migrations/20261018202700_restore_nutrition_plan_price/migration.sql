-- AlterTable
ALTER TABLE "MemberBodyMeasurement" ADD COLUMN     "calcAge" INTEGER,
ADD COLUMN     "calcSex" TEXT;

-- AlterTable
ALTER TABLE "NutritionPlanTemplate" ADD COLUMN     "isFree" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "price" DECIMAL(65,30);
