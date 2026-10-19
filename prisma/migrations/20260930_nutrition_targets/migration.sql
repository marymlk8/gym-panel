-- هدف کالری و ماکروی روزانه روی برنامه‌ی غذایی شاگرد
ALTER TABLE "MemberNutritionPlan" ADD COLUMN "targetCalories" INTEGER;
ALTER TABLE "MemberNutritionPlan" ADD COLUMN "targetProtein" INTEGER;
ALTER TABLE "MemberNutritionPlan" ADD COLUMN "targetCarbs" INTEGER;
ALTER TABLE "MemberNutritionPlan" ADD COLUMN "targetFat" INTEGER;
