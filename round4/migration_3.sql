-- Migration 3 (PostgreSQL)
-- بعد از migration.sql اجرا شود. همه‌ی دستورها IF NOT EXISTS دارند؛
-- اگر migration_2 را قبلاً اجرا کرده‌اید، اجرای دوباره‌ی این فایل بی‌خطر است.
-- ستون‌های جدید nullable یا دارای مقدار پیش‌فرض‌اند؛ داده‌ی قبلی دست نمی‌خورد.

-- ۱) ثبت «کدام برنامه» در ردیف پرداخت (خرید مستقل برنامه)
ALTER TABLE "TuitionItem"
  ADD COLUMN IF NOT EXISTS "planTemplateId" INTEGER,
  ADD COLUMN IF NOT EXISTS "planTitle"      TEXT;

-- ۲) قیمت برای قالب برنامه‌ی غذایی (قالب تمرینی از قبل isFree و price دارد)
ALTER TABLE "NutritionPlanTemplate"
  ADD COLUMN IF NOT EXISTS "isFree" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "price"  DECIMAL(65,30);
