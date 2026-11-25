import { PAID_OR_GRACE_WHERE } from "./tuitionPeriods";

// ============================================================
// reconcileSessionOnStatusChange
//
// وقتی وضعیتِ یک رکورد حضور و غیابِ از قبل ثبت‌شده تغییر می‌کند
// (مثلاً از CANCELLED به PRESENT یا برعکس)، این تابع usedSessions
// دوره‌ی شهریه‌ی مربوطه را هم‌زمان و در همان تراکنش تصحیح می‌کند
// تا شمارش جلسات با واقعیت هماهنگ بماند.
//
// قوانین:
// ۱. اگر وضعیت قبلی و جدید هر دو «مصرف‌کننده‌ی جلسه» باشند
//    (PRESENT/ABSENT) یا هر دو CANCELLED باشند، هیچ
//    تغییری در usedSessions لازم نیست.
// ۲. لغو -> حاضر/غایب: یک جلسه از دوره‌ی شهریه‌ی همان تاریخ
//    مصرف می‌شود (با همان اعتبارسنجی ظرفیت که در ثبت جلسه‌ی جدید
//    انجام می‌شود).
// ۳. حاضر/غایب -> لغو: جلسه‌ی مصرف‌شده به دوره‌ی شهریه‌ی
//    مربوطه برگردانده می‌شود (usedSessions کاهش می‌یابد). دوره
//    فقط زمانی دوباره isActive می‌شود که دوره‌ی فعال دیگری برای
//    همان شاگرد/کلاس وجود نداشته باشد، تا از فعال بودن هم‌زمان دو
//    دوره جلوگیری شود.
//
// این تابع باید همیشه داخل یک prisma.$transaction فراخوانی شود
// (پارامتر tx) تا آپدیت attendance و tuitionPeriod با هم اتمی باشند.
// ============================================================

const SESSION_STATUSES = ["PRESENT", "ABSENT"];

export async function reconcileSessionOnStatusChange({
  tx,
  memberId,
  classId,
  attendanceDate,
  oldStatus,
  newStatus,
}) {
  const wasConsuming = SESSION_STATUSES.includes(oldStatus);
  const willConsume = SESSION_STATUSES.includes(newStatus);

  // هیچ تغییری در مصرف شهریه لازم نیست (مثلاً ABSENT -> PRESENT یا CANCELLED -> CANCELLED)
  if (wasConsuming === willConsume) {
    return { ok: true, tuitionPeriod: null };
  }

  const period = await tx.tuitionPeriod.findFirst({
    where: {
      memberId,
      classId,
      startDate: { lte: attendanceDate },
      endDate: { gte: attendanceDate },
      // فقط دوره‌ی پرداخت‌شده و حذف‌نشده، یا دوره‌ی در مهلت پرداخت
      ...PAID_OR_GRACE_WHERE,
    },
    orderBy: { startDate: "desc" },
  });

  if (willConsume) {
    // CANCELLED -> حاضر/غایب: باید یک جلسه مصرف شود
    if (!period) {
      return {
        ok: false,
        reason: "NO_ACTIVE_TUITION",
        error: "برای تاریخ این جلسه دوره شهریه‌ای پیدا نشد. لطفاً ابتدا شهریه ثبت کنید.",
      };
    }

    if (period.usedSessions >= period.totalSessions) {
      return {
        ok: false,
        reason: "TUITION_EXPIRED",
        error: "دوره شهریه این کلاس به پایان رسیده و ظرفیت خالی ندارد. لطفاً شهریه جدید ثبت کنید.",
      };
    }

    const updated = await tx.tuitionPeriod.update({
      where: { id: period.id },
      data: {
        usedSessions: { increment: 1 },
        // اگر با این جلسه دوره تکمیل شد، غیرفعال شود
        isActive: period.isActive && period.usedSessions + 1 < period.totalSessions,
      },
    });

    return { ok: true, tuitionPeriod: updated };
  }

  // حاضر/غایب -> CANCELLED: جلسه‌ی مصرف‌شده باید برگردانده شود
  if (!period) {
    // دوره‌ی شهریه‌ی مربوطه دیگر پیدا نمی‌شود (مثلاً حذف شده)؛
    // چیزی برای برگرداندن نیست، اما نباید جلوی تغییر وضعیت گرفته شود.
    return { ok: true, tuitionPeriod: null };
  }

  const otherActivePeriod = await tx.tuitionPeriod.findFirst({
    where: {
      memberId,
      classId,
      isActive: true,
      id: { not: period.id },
    },
  });

  const newUsedSessions = Math.max(period.usedSessions - 1, 0);

  const updated = await tx.tuitionPeriod.update({
    where: { id: period.id },
    data: {
      usedSessions: newUsedSessions,
      // فقط وقتی دوره‌ی فعال دیگری وجود ندارد دوباره فعال می‌شود
      // تا از فعال بودن هم‌زمان دو دوره شهریه جلوگیری شود
      isActive: !otherActivePeriod && newUsedSessions < period.totalSessions,
    },
  });

  return { ok: true, tuitionPeriod: updated };
}
