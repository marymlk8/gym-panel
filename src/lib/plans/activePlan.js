// src/lib/plans/activePlan.js
// شرط Prisma برای «برنامه‌ی جاری شاگرد».
//
// برنامه‌ی شاگرد از دو منبع می‌آید:
//  • برنامه‌ی کلاس: به دوره‌ی شهریه وصل است و تا پایان همان دوره جاری است.
//  • خرید مستقل برنامه: به دوره‌ی شهریه وابسته نیست و انقضا ندارد؛ تا وقتی
//    پرداختش حذف نشده، جاری است (و با برنامه‌ی جدیدتر جایگزین می‌شود).
//
// همه‌ی جاهایی که قبلاً می‌نوشتند
//   { isActive: true, tuitionPeriod: { isActive: true, startDate: {lte: now}, endDate: {gte: now} } }
// باید از همین تابع استفاده کنند.

export function currentPlanWhere(now = new Date()) {
  return {
    isActive: true,
    OR: [
      { tuitionPeriod: { isActive: true, startDate: { lte: now }, endDate: { gte: now } } },
      { tuitionItem: { tuition: { deletedAt: null } } },
    ],
  };
}

/** آیا مربی به این برنامه‌ی اختصاص‌یافته دسترسی دارد؟ (مالک برنامه، یا مربی کلاسِ دوره) */
export async function coachCanAccessMemberPlan(coachId, plan, coachOwnsPeriod) {
  if (!coachId || !plan) return false;
  if (plan.coachId === coachId) return true;
  if (plan.tuitionPeriodId == null) return false; // خرید مستقل: فقط مربیِ فروشنده/مالک
  return Boolean(await coachOwnsPeriod(coachId, plan.tuitionPeriodId));
}
