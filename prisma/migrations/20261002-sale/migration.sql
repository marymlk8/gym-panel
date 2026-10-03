-- خرید مستقل برنامه: برنامه‌ی شاگرد دیگر به «دوره‌ی شهریه» وابسته نیست.
-- هر برنامه‌ی اختصاص‌یافته دقیقاً از یکی از دو منبع می‌آید:
--   ۱) tuitionPeriodId  → برنامه‌ی کلاس (مثل قبل)
--   ۲) tuitionItemId    → خرید مستقل برنامه (ردیف TuitionItem از نوع WORKOUT_PLAN / NUTRITION_PLAN)

BEGIN;

-- ---------- برنامه‌ی تمرینی ----------
ALTER TABLE "MemberWorkoutPlan" ALTER COLUMN "tuitionPeriodId" DROP NOT NULL;
ALTER TABLE "MemberWorkoutPlan" ADD COLUMN "tuitionItemId" INTEGER;

CREATE UNIQUE INDEX "MemberWorkoutPlan_tuitionItemId_key" ON "MemberWorkoutPlan"("tuitionItemId");

ALTER TABLE "MemberWorkoutPlan"
  ADD CONSTRAINT "MemberWorkoutPlan_tuitionItemId_fkey"
  FOREIGN KEY ("tuitionItemId") REFERENCES "TuitionItem"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MemberWorkoutPlan"
  ADD CONSTRAINT "MemberWorkoutPlan_single_source_chk"
  CHECK ((("tuitionPeriodId" IS NOT NULL)::int + ("tuitionItemId" IS NOT NULL)::int) = 1);

-- ---------- برنامه‌ی غذایی ----------
ALTER TABLE "MemberNutritionPlan" ALTER COLUMN "tuitionPeriodId" DROP NOT NULL;
ALTER TABLE "MemberNutritionPlan" ADD COLUMN "tuitionItemId" INTEGER;

CREATE UNIQUE INDEX "MemberNutritionPlan_tuitionItemId_key" ON "MemberNutritionPlan"("tuitionItemId");

ALTER TABLE "MemberNutritionPlan"
  ADD CONSTRAINT "MemberNutritionPlan_tuitionItemId_fkey"
  FOREIGN KEY ("tuitionItemId") REFERENCES "TuitionItem"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MemberNutritionPlan"
  ADD CONSTRAINT "MemberNutritionPlan_single_source_chk"
  CHECK ((("tuitionPeriodId" IS NOT NULL)::int + ("tuitionItemId" IS NOT NULL)::int) = 1);

COMMIT;

-- نکته: خریدهای مستقل قدیمی (ساخته‌شده با /api/tuitions/plan-only) همچنان با
-- «دوره‌ی بدون کلاس» کار می‌کنند و نیازی به backfill ندارند.
