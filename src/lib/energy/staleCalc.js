// src/lib/energy/staleCalc.js
// نتیجه‌ی محاسبه‌گر (bmr/tdee/targetCalories) روی همان ردیف اندازه‌گیری ذخیره می‌شود.
// اگر وزن (یا چربی) همان ردیف عوض شود، این اعداد با داده‌ی جدید نمی‌خوانند.
// به‌جای ماندنِ عددِ قدیمی با ظاهر «جاری»، فقط خودِ اعداد پاک می‌شوند؛
// «مبنا» (goalType، activityLevel، calculatedAt) می‌ماند تا مربی بداند قبلاً چه انتخابی کرده بود.

const changed = (a, b) => {
  const x = a == null ? null : Number(a);
  const y = b == null ? null : Number(b);
  if (x == null && y == null) return false;
  if (x == null || y == null) return true;
  return Math.abs(x - y) > 1e-6;
};

/**
 * @param existing  { weight, bodyFat } ردیف فعلی
 * @param next      { weight, bodyFat } مقدارهای جدید
 * @returns { weightChanged, calcReset } — calcReset آماده‌ی ریختن در data پریزما (یا null)
 */
export function detectStaleCalc(existing, next) {
  if (!existing) return { weightChanged: false, calcReset: null };
  const weightChanged = changed(existing.weight, next.weight);
  const fatChanged = changed(existing.bodyFat, next.bodyFat);
  return {
    weightChanged,
    calcReset: weightChanged || fatChanged ? { bmr: null, tdee: null, targetCalories: null } : null,
  };
}
