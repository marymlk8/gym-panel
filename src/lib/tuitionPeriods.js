

// ============================================================
// منطق دوره‌ی شهریه
//
// این فایل هیچ وابستگی‌ای به Prisma ندارد تا بتوان آن را جداگانه تست کرد.
//
// ── ثبت شهریه (planTuitionPeriod) ───────────────────────────
// هر پرداخت = یک دوره‌ی جدید.
//   ۱) دوره‌ی معلق (isActive=false, tuitionId=null) وجود دارد
//      → همان دوره فعال می‌شود.
//   ۲) دوره‌ی معلق وجود ندارد (بعد از تمام شدن دوره‌ی قبلی، یا شاگردی
//      که قبل از این سیستم ثبت‌نام شده) → دوره‌ی جدید ساخته می‌شود.
//   ۳) دوره‌ی فعالِ «زنده» وجود دارد (منقضی نشده و جلسه دارد)
//      → ثبت شهریه ممنوع است (BLOCKED).
//
// ── تمدید مهلت (computeExtendedEndDate) ─────────────────────
// تمدید یعنی جابه‌جا کردن «تاریخ پایان» همان دوره، بدون پرداخت و
// بدون ساخت دوره‌ی جدید. مثلاً ماه تمام شده و ۲ جلسه مانده، باشگاه
// یک هفته مهلت می‌دهد تا شاگرد همان دو جلسه را بگذراند.
// ============================================================

const DAY_MS = 24 * 60 * 60 * 1000;

// افزودن ماه با جلوگیری از سرریز (۳۱ ژانویه + ۱ ماه = ۲۸/۲۹ فوریه)
export function addMonthsClamped(date, months = 1) {
  const result = new Date(date.getTime());
  const day = result.getDate();

  result.setDate(1);
  result.setMonth(result.getMonth() + months);

  const lastDayOfMonth = new Date(
    result.getFullYear(),
    result.getMonth() + 1,
    0
  ).getDate();

  result.setDate(Math.min(day, lastDayOfMonth));
  return result;
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

export function getRemainingSessions(period) {
  return Math.max(
    Number(period?.totalSessions || 0) - Number(period?.usedSessions || 0),
    0
  );
}

// دوره‌ی «زنده»: فعال است، منقضی نشده و جلسه‌ی باقی‌مانده دارد.
export function isLivePeriod(period, now) {
  if (!period?.isActive) return false;

  const endDate = period.endDate ? new Date(period.endDate) : null;
  const expired = Boolean(endDate && endDate <= now);

  return !expired && getRemainingSessions(period) > 0;
}

function byStartDateDesc(a, b) {
  return new Date(b.startDate).getTime() - new Date(a.startDate).getTime();
}

/**
 * @param {object}    args
 * @param {Array}     args.periods             دوره‌های فعال + دوره‌های معلق این شاگرد در این کلاس
 * @param {number}    args.classTotalSessions  تعداد جلسات یک دوره طبق تعریف کلاس
 * @param {Date}      args.paidAt              زمان پرداخت
 * @param {Date|null} [args.sessionStart]      شروع دوره، اگر باید قبل از زمان پرداخت باشد
 *                                             (ثبت‌نام دیرهنگام گروهی: غیبت جلسه‌ی اول)
 */
export function planTuitionPeriod({
  periods,
  classTotalSessions,
  paidAt,
  sessionStart = null,
}) {
  const activePeriods = periods.filter((p) => p.isActive);

  const livePeriod =
    activePeriods
      .filter((p) => isLivePeriod(p, paidAt))
      .sort(byStartDateDesc)[0] || null;

  if (livePeriod) {
    return {
      mode: "BLOCKED",
      livePeriod,
      remainingSessions: getRemainingSessions(livePeriod),
    };
  }

  const pending =
    periods
      .filter(
        (p) =>
          !p.isActive && (p.tuitionId === null || p.tuitionId === undefined)
      )
      .sort(byStartDateDesc)[0] || null;

  const startDate =
    sessionStart && sessionStart.getTime() < paidAt.getTime()
      ? sessionStart
      : paidAt;

  return {
    mode: pending ? "ACTIVATE_PENDING" : "CREATE_NEW",
    pendingPeriodId: pending ? pending.id : null,
    // دوره‌های «فعال» ولی منقضی‌شده/تمام‌شده بسته می‌شوند تا
    // همیشه حداکثر یک دوره‌ی فعال داشته باشیم.
    deactivateIds: activePeriods.map((p) => p.id),
    totalSessions: Number(classTotalSessions),
    startDate,
    endDate: addMonthsClamped(paidAt, 1),
  };
}

/**
 * تاریخ پایان جدید برای «تمدید مهلت».
 *  - دوره منقضی شده: از «امروز» به اندازه‌ی days روز مهلت
 *  - دوره هنوز زنده: به تاریخ پایان فعلی days روز اضافه می‌شود
 */
export function computeExtendedEndDate({ endDate, now, days }) {
  const currentEnd = endDate ? new Date(endDate) : null;
  const base = currentEnd && currentEnd > now ? currentEnd : now;
  return addDays(base, days);
}
