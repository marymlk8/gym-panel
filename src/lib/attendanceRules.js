// src/lib/attendanceRules.js
//
// تنها منبع حقیقت (single source of truth) برای قوانین حضور و غیاب.
// هم هشدار (/api/attendances/pending) و هم ثبت (/api/members/[id]/attendance)
// از همین فایل استفاده می‌کنند تا هرگز هشداری نمایش داده نشود که ثبتش ممکن نیست.

import { attendablePeriodWhere } from "./tuitionPeriods";

export const TEHRAN_OFFSET = "+03:30";
export const VALID_STATUSES = ["PRESENT", "ABSENT", "EXCUSED", "CANCELLED"];
// این وضعیت‌ها از شهریه یک جلسه کم می‌کنند
export const SESSION_STATUSES = ["PRESENT", "ABSENT"];

/* ------------------------------------------------------------------ */
/* خطای قانونی: با کد و وضعیت HTTP مشخص به کلاینت برمی‌گردد            */
/* ------------------------------------------------------------------ */

export class AttendanceRuleError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "AttendanceRuleError";
    this.code = code;
    this.status = status;
  }
}

export const RULE_MESSAGES = {
  NO_TUITION: "دوره شهریه‌ای که این تاریخ را پوشش بدهد پیدا نشد. ابتدا شهریه را ثبت کنید یا وضعیت «موجه/لغو» را انتخاب کنید.",
  TUITION_EXHAUSTED: "ظرفیت دوره شهریه‌ای که این تاریخ را پوشش می‌دهد تمام شده است.",
  ALREADY_RECORDED: "حضور این جلسه قبلاً ثبت شده است.",
  FUTURE_DATE: "ثبت حضور برای تاریخ آینده مجاز نیست.",
  NO_SCHEDULE: "برای این تاریخ، جلسه‌ای در برنامه‌ی این کلاس ثبت نشده است.",
};

/* ------------------------------------------------------------------ */
/* تاریخ                                                               */
/* ------------------------------------------------------------------ */

/**
 * ورودی: رشته‌ی YYYY-MM-DD یا ISO میلادی.
 * خروجی: { ymd, start, end } بر اساس وقت تهران، یا null اگر نامعتبر بود.
 */
export function getGregorianDateRange(dateInput) {
  const ymd = String(dateInput ?? "").slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!match) return null;

  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  // جلوگیری از تاریخ‌هایی مثل 2026-02-31 که JS آن‌ها را به ماه بعد می‌برد
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    return null;
  }

  return {
    ymd,
    start: new Date(`${ymd}T00:00:00${TEHRAN_OFFSET}`),
    end: new Date(`${ymd}T23:59:59.999${TEHRAN_OFFSET}`),
  };
}

/** شنبه=0 ... جمعه=6 */
export function getProjectDayOfWeek(range) {
  const [y, m, d] = range.ymd.split("-").map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // یکشنبه=0
  return (utcDay + 1) % 7;
}

/** اگر شروع آن روز (به وقت تهران) بعد از الان باشد، آینده است. امروز مجاز است. */
export function isFutureDate(range, now = Date.now()) {
  return range.start.getTime() > now;
}

/* ------------------------------------------------------------------ */
/* جلسه (schedule)                                                     */
/* ------------------------------------------------------------------ */

/**
 * کلاس گروهی از classSchedule و بقیه‌ی انواع (PRIVATE / SEMI_PRIVATE)
 * از memberSchedule استفاده می‌کنند.
 */
export async function resolveSchedule(db, { classType, classId, memberId, dayOfWeek, scheduleId }) {
  const isGroup = classType === "GROUP";
  const where = { classId, dayOfWeek };

  if (scheduleId != null && scheduleId !== "") {
    const id = Number(scheduleId);
    if (!Number.isInteger(id) || id <= 0) return { schedule: null, scheduleType: isGroup ? "CLASS" : "MEMBER" };
    where.id = id;
  }

  if (isGroup) {
    const schedule = await db.classSchedule.findFirst({ where, orderBy: { startTime: "asc" } });
    return { schedule, scheduleType: "CLASS" };
  }

  const schedule = await db.memberSchedule.findFirst({
    where: { ...where, memberId },
    orderBy: { startTime: "asc" },
  });
  return { schedule, scheduleType: "MEMBER" };
}

/* ------------------------------------------------------------------ */
/* شهریه                                                               */
/* ------------------------------------------------------------------ */

/**
 * قانون واحد شهریه.
 * دوره‌ای معتبر است که تاریخ جلسه داخل بازه‌اش بیفتد و ظرفیت داشته باشد.
 * عمداً به isActive وابسته نیست؛ isActive فقط نشان می‌دهد دوره «فعلی» است،
 * نه این‌که جلسات گذشته‌ی داخل بازه‌اش قابل ثبت نیستند.
 * اما «پرداخت‌شده بودن» شرط لازم است: دوره‌ای که به پرداخت (tuitionId) وصل
 * نیست یا پرداختش حذف شده، شهریه‌ی معتبر حساب نمی‌شود. این فیلتر در
 * کوئری‌های findTuitionForDate و /api/attendances/pending اعمال می‌شود.
 *
 * خروجی: { status: "OK" | "NO_PERIOD" | "EXHAUSTED", period }
 */
export function evaluateTuition(periods, range) {
  const startMs = range.start.getTime();
  const endMs = range.end.getTime();

  const covering = periods.filter(
    (p) => new Date(p.startDate).getTime() <= endMs && new Date(p.endDate).getTime() >= startMs
  );

  if (!covering.length) return { status: "NO_PERIOD", period: null };

  const usable = covering.find((p) => Number(p.usedSessions) < Number(p.totalSessions));
  if (!usable) return { status: "EXHAUSTED", period: null };

  return { status: "OK", period: usable };
}

export async function findTuitionForDate(db, { memberId, classId, range }) {
  const periods = await db.tuitionPeriod.findMany({
    where: {
      memberId,
      classId,
      startDate: { lte: range.end },
      endDate: { gte: range.start },
      // دوره‌ی معلقِ ثبت‌نام (tuitionId=null و بدون مهلت) یعنی هنوز پرداخت نشده.
      // پرداخت حذف‌شده (soft delete) هم معتبر نیست.
      // دوره‌ی «در مهلت پرداخت» (graceUntil) معتبر است.
      ...attendablePeriodWhere(),
    },
    orderBy: { startDate: "desc" },
  });
  return evaluateTuition(periods, range);
}

/**
 * کم کردن یک جلسه به‌صورت اتمیک.
 * updateMany با شرط usedSessions < totalSessions تضمین می‌کند دو درخواست همزمان
 * نمی‌توانند ظرفیت را از سقف رد کنند.
 * isActive هیچ‌وقت دوباره true نمی‌شود؛ فقط وقتی ظرفیت پر شد false می‌شود.
 */
export async function consumeSession(tx, period) {
  const { count } = await tx.tuitionPeriod.updateMany({
    where: { id: period.id, usedSessions: { lt: period.totalSessions } },
    data: { usedSessions: { increment: 1 } },
  });

  if (count !== 1) {
    throw new AttendanceRuleError("TUITION_EXHAUSTED", RULE_MESSAGES.TUITION_EXHAUSTED, 409);
  }

  const updated = await tx.tuitionPeriod.findUnique({ where: { id: period.id } });

  if (updated.isActive && updated.usedSessions >= updated.totalSessions) {
    return tx.tuitionPeriod.update({ where: { id: period.id }, data: { isActive: false } });
  }
  return updated;
}
