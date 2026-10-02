/**
 * سطح دسترسی قالب‌های برنامه (تمرینی و غذایی)
 *
 *  PRIVATE: فقط مربی سازنده (و ادمین/منشی) می‌بیند و به شاگردان خودش اختصاص می‌دهد.
 *  PUBLIC : همه‌ی مربی‌ها می‌بینند و برای شاگردان خودشان استفاده می‌کنند.
 *           ویرایش/حذف/غیرفعال‌سازی فقط با مربی سازنده است.
 */

export const PLAN_VISIBILITY = { PRIVATE: "PRIVATE", PUBLIC: "PUBLIC" };

export const PLAN_VISIBILITY_OPTIONS = [
  { value: "PRIVATE", label: "خصوصی", hint: "فقط خودم می‌بینم و فقط برای شاگردان خودم استفاده می‌کنم." },
  { value: "PUBLIC", label: "عمومی", hint: "همه‌ی مربی‌ها می‌بینند و می‌توانند برای شاگردان خودشان استفاده کنند." },
];

/** ورودی کاربر را به PRIVATE/PUBLIC تبدیل می‌کند؛ نامعتبر => null */
export function parseVisibility(value, fallback = null) {
  if (value === undefined || value === null || value === "") return fallback;
  const v = String(value).trim().toUpperCase();
  return v === "PRIVATE" || v === "PUBLIC" ? v : null;
}

/** شرط Prisma برای لیست: قالب‌های خود مربی + همه‌ی قالب‌های عمومی */
export function visibleToCoachWhere(coachId) {
  return { OR: [{ coachId }, { visibility: "PUBLIC" }] };
}

/** آیا مربی می‌تواند این قالب را ببیند/به شاگرد خودش اختصاص دهد؟ */
export function coachCanUsePlan(plan, coachId) {
  if (!plan || !coachId) return false;
  return plan.coachId === coachId || plan.visibility === "PUBLIC";
}

/** آیا مربی سازنده‌ی قالب است؟ (ویرایش/حذف فقط برای سازنده) */
export function coachOwnsPlan(plan, coachId) {
  return Boolean(plan && coachId && plan.coachId === coachId);
}
