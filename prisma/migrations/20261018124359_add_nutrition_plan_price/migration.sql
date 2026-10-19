-- AlterTable
ALTER TABLE "NutritionPlanTemplate" ADD COLUMN     "isFree" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "price" DECIMAL(65,30);

-- CreateIndex
CREATE INDEX "Member_phone_idx" ON "Member"("phone");

-- CreateIndex
CREATE INDEX "Member_lastname_firstname_idx" ON "Member"("lastname", "firstname");
