// src/lib/energy/thresholds.js
// آستانه‌های «قدیمی شدن» و «هم‌خوانی» در یک‌جا؛ قبلاً در سه فایل با عددهای جدا بود.

// تغییر وزنی که پس از آن «محاسبه‌ی ذخیره‌شده قدیمی است» (EnergyBalanceCard)
export const WEIGHT_RECALC_KG = 0.5;

// تلورانس مقایسه‌ی «دریافت برنامه» با «هدف»: بیشترِ ۱۰۰ کیلوکالری و ۵٪ هدف
export const INTAKE_TOLERANCE_MIN_KCAL = 100;
export const INTAKE_TOLERANCE_PCT = 0.05;
export const intakeTolerance = (target) =>
  Math.max(INTAKE_TOLERANCE_MIN_KCAL, Math.round(Number(target) * INTAKE_TOLERANCE_PCT));

// بنر «هدف ثبت‌شده‌ی برنامه با محاسبه‌ی امروز نمی‌خواند»: بیشترِ ۷۵ کیلوکالری و ۴٪ هدف
// (افت/افزایش ~۸ کیلو وزن هدف را فقط حدود ۱۰۰ کیلوکالری جابه‌جا می‌کند؛ پس آستانه باید کم باشد)
export const PLAN_REVIEW_MIN_KCAL = 75;
export const PLAN_REVIEW_PCT = 0.04;
