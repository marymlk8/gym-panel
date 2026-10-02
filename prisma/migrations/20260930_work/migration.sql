-- سطح دسترسی قالب‌های برنامه: خصوصی / عمومی
-- (برنامه‌های موجود به‌صورت پیش‌فرض «خصوصی» می‌مانند تا رفتار فعلی تغییر نکند)

CREATE TYPE "PlanVisibility" AS ENUM ('PRIVATE', 'PUBLIC');

ALTER TABLE "WorkoutPlanTemplate"
  ADD COLUMN "visibility" "PlanVisibility" NOT NULL DEFAULT 'PRIVATE';

ALTER TABLE "NutritionPlanTemplate"
  ADD COLUMN "visibility" "PlanVisibility" NOT NULL DEFAULT 'PRIVATE';

CREATE INDEX "WorkoutPlanTemplate_visibility_idx" ON "WorkoutPlanTemplate"("visibility");
CREATE INDEX "NutritionPlanTemplate_visibility_idx" ON "NutritionPlanTemplate"("visibility");
