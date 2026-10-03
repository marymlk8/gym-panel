-- Migration 2: ثبت «کدام برنامه» در خرید مستقل برنامه (PostgreSQL)
-- بعد از migration.sql اجرا شود. ستون‌ها nullable‌اند؛ داده‌ی قبلی دست نمی‌خورد.

ALTER TABLE "TuitionItem"
  ADD COLUMN "planTemplateId" INTEGER,
  ADD COLUMN "planTitle"      TEXT;
