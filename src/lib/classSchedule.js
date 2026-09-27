// ======================================================
// توابع مشترک مربوط به برنامه‌های زمانی کلاس (Schedule)
//
// این توابع قبلاً به‌صورت جداگانه (و با تفاوت‌های جزئی و باگ‌زا)
// در چند فایل route.js کپی شده بودند:
//   - app/api/classes/[id]/route.js   (نسخه‌ی قدیمی/ناقص)
//   - app/api/classes/[id]/schedules/route.js
//   - app/api/classes/[id]/schedules/[scheduleId]/route.js
//
// حالا یک نسخه‌ی واحد اینجاست تا هر تغییر/باگ‌فیکس آینده فقط
// یک‌بار نوشته شود و همه‌جا اعمال شود.
// ======================================================

export const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseId(value) {
  const id = Number(value);

  if (!Number.isInteger(id) || id <= 0) {
    return null;
  }

  return id;
}

export function normalizeTime(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function isValidTime(value) {
  return TIME_PATTERN.test(value);
}

export function hasTimeOverlap(startTime, endTime, schedules) {
  return schedules.some(
    (schedule) => startTime < schedule.endTime && endTime > schedule.startTime
  );
}

/**
 * بررسی تداخل زمانی یک مربی در کل آکادمی: هم برنامه‌های کلاس‌های
 * گروهی و هم برنامه‌های شاگردهای خصوصی/نیمه‌خصوصیِ همان مربی،
 * فقط در کلاس‌های فعال (کلاس‌های آرشیوشده نباید مانع ثبت برنامه‌ی
 * جدید بشوند).
 *
 * client می‌تواند prisma معمولی یا یک tx (داخل $transaction) باشد؛
 * همین است که اجازه می‌دهد این تابع هم بیرون و هم داخل تراکنش
 * استفاده شود.
 */
export async function hasCoachWideConflict(
  client,
  { coachId, dayOfWeek, startTime, endTime, excludeClassId = null }
) {
  if (!coachId) return false;

  const classWhere = {
    coachId,
    isActive: true,
    ...(excludeClassId ? { id: { not: excludeClassId } } : {}),
  };

  const [groupSchedules, memberSchedules] = await Promise.all([
    client.classSchedule.findMany({
      where: { dayOfWeek, class: classWhere },
      select: { startTime: true, endTime: true },
    }),
    client.memberSchedule.findMany({
      where: { dayOfWeek, class: classWhere },
      select: { startTime: true, endTime: true },
    }),
  ]);

  return hasTimeOverlap(startTime, endTime, [
    ...groupSchedules,
    ...memberSchedules,
  ]);
}
