// src/lib/nutrition/planReview.js
// «آیا هدف ثبت‌شده‌ی برنامه هنوز با محاسبه‌ی امروز می‌خواند؟»
// محاسبه‌گر همیشه با آخرین وزن کار می‌کند؛ پس اگر وزن شاگرد عوض شده باشد،
// عدد امروز از هدفی که روز ثبت برنامه گذاشته‌اند فاصله می‌گیرد. این تابع همین فاصله را می‌سنجد.
// فقط هشدار می‌دهد؛ چیزی را تغییر نمی‌دهد.

import { PLAN_REVIEW_MIN_KCAL as MIN_DIFF_KCAL, PLAN_REVIEW_PCT as MIN_DIFF_PCT } from "@/lib/energy/thresholds";
// آستانه‌ها در lib/energy/thresholds.js (یک منبع برای همه)

/**
 * @param planTarget  هدف کالری ثبت‌شده روی برنامه (یا null)
 * @param result      خروجی calcPlan() با وزن فعلی و مبنای ثبت‌شده‌ی شاگرد
 */
export function reviewPlanTarget({ planTarget, result }) {
  const planKcal = Number(planTarget);
  if (!Number.isFinite(planKcal) || planKcal <= 0) return null; // برنامه هدفی ندارد
  if (!result || result.tdee == null || !(result.target > 0)) return null; // اطلاعات شاگرد برای محاسبه کافی نیست

  const currentTarget = result.target;
  const diff = Math.round(planKcal - currentTarget);
  const threshold = Math.max(MIN_DIFF_KCAL, Math.round(currentTarget * MIN_DIFF_PCT));

  return {
    needsReview: Math.abs(diff) >= threshold,
    planTarget: Math.round(planKcal),
    currentTarget: Math.round(currentTarget),
    diff, // مثبت: برنامه از نیاز امروز بیشتر است
    direction: diff > 0 ? "ABOVE" : diff < 0 ? "BELOW" : "SAME",
  };
}
