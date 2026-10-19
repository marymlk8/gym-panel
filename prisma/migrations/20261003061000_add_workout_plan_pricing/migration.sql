-- Add pricing metadata to workout plan templates.
ALTER TABLE "WorkoutPlanTemplate"
  ADD COLUMN "isFree" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "price" DECIMAL(65,30);
