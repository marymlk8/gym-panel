-- Migration: سهم مالی مربی، قیمت برنامه‌ها و ریز اقلام پرداخت (PostgreSQL)
-- همه‌ی ستون‌ها nullable/default دارند؛ داده‌ی قبلی دست نمی‌خورد.

ALTER TABLE "Coach"
  ADD COLUMN "tuitionSharePercent" DECIMAL(5,2),
  ADD COLUMN "planSharePercent"    DECIMAL(5,2),
  ADD COLUMN "workoutPlanPrice"    DECIMAL(65,30),
  ADD COLUMN "nutritionPlanPrice"  DECIMAL(65,30);

CREATE TYPE "TuitionItemType" AS ENUM ('CLASS', 'WORKOUT_PLAN', 'NUTRITION_PLAN');

CREATE TABLE "TuitionItem" (
  "id"               SERIAL PRIMARY KEY,
  "tuitionId"        INTEGER NOT NULL,
  "type"             "TuitionItemType" NOT NULL,
  "amount"           DECIMAL(65,30) NOT NULL,
  "sharePercent"     DECIMAL(5,2),
  "coachShareAmount" DECIMAL(65,30) NOT NULL DEFAULT 0,
  "createdAt"        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TuitionItem_tuitionId_fkey"
    FOREIGN KEY ("tuitionId") REFERENCES "Tuition"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "TuitionItem_tuitionId_idx" ON "TuitionItem"("tuitionId");
CREATE INDEX "TuitionItem_type_idx" ON "TuitionItem"("type");
