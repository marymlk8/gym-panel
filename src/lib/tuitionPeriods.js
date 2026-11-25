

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
// ── مهلت پرداخت (grace) ─────────────────────────────────────
// مدیر می‌تواند به شاگردی که هنوز شهریه نداده چند روز مهلت بدهد.
// مهلت یعنی یک دوره‌ی فعال با tuitionId=null و graceUntil مشخص
// (endDate همان graceUntil است، پس بعد از سررسید خودبه‌خود
// دیگر قابل حضور نیست). جلسه‌هایی که در مهلت ثبت می‌شوند به
// همین دوره می‌چسبند و هنگام پرداخت (ACTIVATE_GRACE) حفظ می‌شوند.
//
// ── تمدید مهلت (computeExtendedEndDate) ─────────────────────
// تمدید یعنی جابه‌جا کردن «تاریخ پایان» همان دوره، بدون پرداخت و
// بدون ساخت دوره‌ی جدید. مثلاً ماه تمام شده و ۲ جلسه مانده، باشگاه
// یک هفته مهلت می‌دهد تا شاگرد همان دو جلسه را بگذراند.
// ============================================================

import { noBlockingInstallmentWhere } from "./installments";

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

// دوره‌ی «مهلت پرداخت»: پرداخت ندارد ولی graceUntil دارد.
export function isGracePeriod(period) {
  return (
    (period?.tuitionId === null || period?.tuitionId === undefined) &&
    period?.graceUntil !== null &&
    period?.graceUntil !== undefined
  );
}

export function isGraceExpired(period, now) {
  return isGracePeriod(period) && new Date(period.graceUntil) <= now;
}

export function computeGraceUntil({ now, days }) {
  return addDays(now, days);
}

// شرط Prisma: «دوره‌ی پرداخت‌شده‌ی حذف‌نشده» یا «دوره‌ی در مهلت».
// همه‌ی کوئری‌هایی که برای حضور و غیاب دوره‌ی معتبر پیدا می‌کنند
// از همین استفاده می‌کنند. (داخل where نباید کلید OR دیگری باشد.)
export const PAID_OR_GRACE_WHERE = {
  OR: [
    { tuitionId: { not: null }, tuition: { deletedAt: null } },
    { tuitionId: null, graceUntil: { not: null } },
  ],
};

// دوره‌ی «قابل ثبت حضور و غیاب»: پرداخت‌شده یا در مهلت پرداخت، و بدون قسط معوقِ
// از مهلت گذشته. (برای ویرایش وضعیت حضورِ قبلاً ثبت‌شده فقط PAID_OR_GRACE_WHERE کافی است.)
export function attendablePeriodWhere(now = new Date()) {
  return { ...PAID_OR_GRACE_WHERE, ...noBlockingInstallmentWhere(now) };
}

// دوره‌های مهلتِ سررسیدشده و پرداخت‌نشده را غیرفعال می‌کند.
// کرون نداریم؛ این تابع هنگام خواندن (هشدارها و اعطای مهلت) صدا زده می‌شود.
export async function expireOverdueGraces(db, now = new Date()) {
  return db.tuitionPeriod.updateMany({
    where: {
      tuitionId: null,
      graceUntil: { not: null, lt: now },
      isActive: true,
    },
    data: { isActive: false },
  });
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

  // دوره‌ی مهلت‌دار پرداخت‌نشده «دوره‌ی پرداخت‌شده‌ی زنده» نیست
  // و جلوی ثبت شهریه را نمی‌گیرد.
  const livePeriod =
    activePeriods
      .filter((p) => !isGracePeriod(p) && isLivePeriod(p, paidAt))
      .sort(byStartDateDesc)[0] || null;

  if (livePeriod) {
    return {
      mode: "BLOCKED",
      livePeriod,
      remainingSessions: getRemainingSessions(livePeriod),
      deactivateIds: [],
    };
  }

  // مهلت پرداخت (حتی اگر سررسیدش گذشته و غیرفعال شده باشد):
  // همان دوره فعال می‌شود تا جلسه‌های مصرف‌شده در مهلت حفظ شوند.
  const gracePeriod =
    periods.filter((p) => isGracePeriod(p)).sort(byStartDateDesc)[0] || null;

  const pending =
    periods
      .filter(
        (p) =>
          !p.isActive &&
          !isGracePeriod(p) &&
          (p.tuitionId === null || p.tuitionId === undefined)
      )
      .sort(byStartDateDesc)[0] || null;

  const startDate =
    sessionStart && sessionStart.getTime() < paidAt.getTime()
      ? sessionStart
      : paidAt;

  const baseStart = gracePeriod ? new Date(gracePeriod.startDate) : null;
  const effectiveStart =
    baseStart && baseStart.getTime() < startDate.getTime() ? baseStart : startDate;

  return {
    mode: gracePeriod
      ? "ACTIVATE_GRACE"
      : pending
        ? "ACTIVATE_PENDING"
        : "CREATE_NEW",
    gracePeriodId: gracePeriod ? gracePeriod.id : null,
    pendingPeriodId: !gracePeriod && pending ? pending.id : null,
    // جلسه‌های مصرف‌شده در مهلت به دوره‌ی پرداخت‌شده منتقل می‌شود.
    usedSessions: gracePeriod ? Number(gracePeriod.usedSessions || 0) : 0,
    // دوره‌های «فعال» ولی منقضی‌شده/تمام‌شده بسته می‌شوند تا
    // همیشه حداکثر یک دوره‌ی فعال داشته باشیم (خودِ دوره‌ی مهلت مستثناست).
    deactivateIds: activePeriods
      .filter((p) => !gracePeriod || p.id !== gracePeriod.id)
      .map((p) => p.id),
    totalSessions: Number(classTotalSessions),
    startDate: effectiveStart,
    // پایان دوره:
    //  - دوره‌ی مهلت‌دار (ACTIVATE_GRACE): یک ماه از «شروع دوره» (روز شروع مهلت)، نه از روز پرداخت.
    //    شاگردی که چند روز دیرتر پرداخت می‌کند، از ماهِ دوره چیزی اضافه نمی‌گیرد.
    //    اگر پرداخت آن‌قدر دیر باشد که این تاریخ همین حالا گذشته باشد، دوره «مرده به دنیا» نیاید؛
    //    در این حالت (فقط) مثل قبل یک ماه از روز پرداخت.
    //  - بقیه‌ی حالت‌ها (دوره‌ی جدید/معلق): مثل قبل یک ماه از روز پرداخت.
    endDate: gracePeriod
      ? graceAwareEndDate(effectiveStart, paidAt)
      : addMonthsClamped(paidAt, 1),
  };
}

/** یک ماه از شروع دوره؛ اگر تا لحظه‌ی پرداخت گذشته باشد، یک ماه از روز پرداخت. */
export function graceAwareEndDate(periodStart, paidAt) {
  const fromStart = addMonthsClamped(periodStart, 1);
  return fromStart.getTime() > new Date(paidAt).getTime() ? fromStart : addMonthsClamped(paidAt, 1);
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
