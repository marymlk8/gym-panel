// src/lib/clubStats.js
// محاسبه‌ی آمار مدیریتی باشگاه برای صفحه‌ی «آمار و عملکرد» (فقط ADMIN).
//
// تعریف‌ها (همه در همین فایل، تا هر عددِ صفحه و هر لیستِ پشت آن دقیقاً از یک منطق بیاید):
//  • شاگرد فعال   = (isPeriodValid) حداقل یک دوره‌ی شهریه‌ی «کلاس» دارد که isActive است، تاریخ پایانش نگذشته،
//                  جلسات باقی دارد و پرداختش حذف نشده (یا در «مهلت پرداخت» است). (همان تعریف لیست شاگردان)
//  • غیرفعال      = فعال نیست.
//  • قطع کرده     = الان فعال نیست و آخرین دوره‌اش در ۳۰ روز اخیر تمام شده (تاریخ یا اتمام جلسات).
//  • بدون حضور    = عضو فعال/دارای ثبت‌نام جاری در کلاسِ فعال، ولی آخرین «حاضر» بیش از ۳۰ روز پیش
//                  (یا هیچ‌وقت حاضر نشده و آخرین دوره‌اش بیش از ۳۰ روز پیش شروع شده).
//  • رو به پایان  = شاگرد فعالی که همه‌ی دوره‌های فعالش ≤ ۷ روز به پایان مانده یا فقط یک جلسه باقی دارد
//                  (همان قانون هشدار شهریه‌ی داشبورد).
//  • برگشته       = در بازه، دوره‌ی جدید شروع شده و فاصله‌ی آن با پایان دوره‌ی قبلی بیش از ۳۰ روز بوده.
//  • برنامه‌ی جاری = currentPlanWhere (برنامه‌ی کلاس تا پایان دوره، خرید مستقل بدون انقضا).

import { currentPlanWhere } from "@/lib/plans/activePlan";
import { PAID_OR_GRACE_WHERE } from "@/lib/tuitionPeriods";
import { toNumber } from "@/lib/finance";

const DAY = 24 * 60 * 60 * 1000;

export const ABSENT_DAYS = 30;
export const LAPSED_DAYS = 30;
export const EXPIRING_DAYS = 7;
export const RETURN_GAP_DAYS = 30;

// کلید هر گروه ← برچسب. هر کلید یک لیست واقعی افراد دارد.
export const SEGMENTS = {
  active: "شاگردان فعال",
  inactive: "شاگردان غیرفعال",
  new: "ثبت‌نام‌های جدید (در بازه)",
  lapsed: `قطع‌کرده‌ها (دوره‌شان در ${ABSENT_DAYS} روز اخیر تمام شده)`,
  longAbsent: `بیش از ${ABSENT_DAYS} روز بدون حضور`,
  returned: "برگشته‌ها (در بازه)",

  workoutYes: "فعال‌ها — دارای برنامه‌ی تمرینی",
  workoutNo: "فعال‌ها — بدون برنامه‌ی تمرینی",
  nutritionYes: "فعال‌ها — دارای برنامه‌ی غذایی",
  nutritionNo: "فعال‌ها — بدون برنامه‌ی غذایی",

  comboAll: "کلاس + تمرینی + غذایی",
  comboCW: "کلاس + تمرینی",
  comboCN: "کلاس + غذایی",
  comboC: "فقط کلاس",
  comboWN: "بدون کلاس — تمرینی + غذایی",
  comboW: "بدون کلاس — فقط تمرینی",
  comboN: "بدون کلاس — فقط غذایی",

  followNoNutrition: "کلاس دارند ولی برنامه‌ی غذایی ندارند",
  followNoWorkout: "کلاس دارند ولی برنامه‌ی تمرینی ندارند",
  followNoPlans: "کلاس دارند ولی هیچ برنامه‌ای ندارند",
  followAbsent: `بیش از ${ABSENT_DAYS} روز مراجعه نکرده‌اند`,
  followExpiring: "اعتبارشان رو به پایان است",
};

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/**
 * تنها تعریف «دوره‌ی کلاسِ معتبر» در کل برنامه (لیست شاگردان، داشبورد و آمار):
 * isActive، تاریخ پایان نگذشته (تا پایان همان روز)، و جلسه‌ی باقی‌مانده.
 */
export function isPeriodValid(period, today = startOfDay(new Date())) {
  const total = Number(period.totalSessions || 0) || 12;
  const used = Number(period.usedSessions || 0);
  return Boolean(period.isActive) && startOfDay(period.startDate) <= today && startOfDay(period.endDate) >= today && used < total;
}

/** تعداد شاگردان فعال (سبک؛ بدون خواندن همه‌ی شاگردان) — همان تعریف loadMemberStates */
export async function countActiveMembers(prisma, now = new Date()) {
  const today = startOfDay(now);
  const periods = await prisma.tuitionPeriod.findMany({
    where: {
      classId: { not: null },
      isActive: true,
      endDate: { gte: today },
      // پرداخت‌شده‌ی حذف‌نشده، یا دوره‌ی «در مهلت پرداخت» (شاگرد می‌تواند حاضر شود)
      ...PAID_OR_GRACE_WHERE,
    },
    select: { memberId: true, endDate: true, totalSessions: true, usedSessions: true, isActive: true },
  });
  return new Set(periods.filter((p) => isPeriodValid(p, today)).map((p) => p.memberId)).size;
}

/**
 * وضعیت همه‌ی شاگردان را یک‌جا می‌خواند و برای هر کدام پرچم‌ها را حساب می‌کند.
 * (تعداد شاگردان یک باشگاه کم است؛ محاسبه در حافظه ساده‌تر و قابل‌اعتمادتر از ده‌ها کوئری گروه‌بندی است.)
 */
export async function loadMemberStates(prisma, { now = new Date(), start = null, end = null } = {}) {
  const today = startOfDay(now);
  const nowMs = now.getTime();

  const [members, lastPresent] = await Promise.all([
    prisma.member.findMany({
      select: {
        id: true,
        firstname: true,
        lastname: true,
        phone: true,
        createdAt: true,
        enrollments: {
          where: { isActive: true, class: { isActive: true } },
          select: { classId: true },
        },
        tuitionPeriods: {
          where: { classId: { not: null }, ...PAID_OR_GRACE_WHERE },
          select: {
            startDate: true,
            endDate: true,
            totalSessions: true,
            usedSessions: true,
            isActive: true,
          },
        },
        workoutPlans: { where: currentPlanWhere(now), select: { id: true }, take: 1 },
        nutritionPlans: { where: currentPlanWhere(now), select: { id: true }, take: 1 },
      },
    }),
    prisma.attendance.groupBy({
      by: ["memberId"],
      where: { status: "PRESENT" },
      _max: { date: true },
    }),
  ]);

  const lastPresentMap = new Map(lastPresent.map((r) => [r.memberId, r._max.date]));

  return members.map((m) => {
    const periods = m.tuitionPeriods.map((p) => ({
      start: new Date(p.startDate),
      end: new Date(p.endDate),
      total: Number(p.totalSessions || 0),
      used: Number(p.usedSessions || 0),
      isActive: p.isActive,
    }));

    const validPeriods = periods.filter((p) =>
      isPeriodValid({ isActive: p.isActive, endDate: p.end, totalSessions: p.total, usedSessions: p.used }, today)
    );
    const active = validPeriods.length > 0;
    const enrolled = m.enrollments.length > 0;

    const hasWorkout = m.workoutPlans.length > 0;
    const hasNutrition = m.nutritionPlans.length > 0;

    const lastPresentAt = lastPresentMap.get(m.id) || null;
    const latestStart = periods.reduce((acc, p) => (!acc || p.start > acc ? p.start : acc), null);
    const absentRef = lastPresentAt || latestStart || m.createdAt;
    const longAbsent = (active || enrolled) && nowMs - new Date(absentRef).getTime() > ABSENT_DAYS * DAY;

    // قطع‌کرده: فعال نیست و آخرین دوره‌اش در ۳۰ روز اخیر تمام شده
    let lapsed = false;
    if (!active && periods.length > 0) {
      const lapseMs = Math.max(...periods.map((p) => Math.min(p.end.getTime(), nowMs)));
      lapsed = nowMs - lapseMs <= LAPSED_DAYS * DAY;
    }

    // رو به پایان: همه‌ی دوره‌های فعال نزدیک پایان باشند
    const expiring =
      active &&
      validPeriods.every((p) => {
        const near = p.end.getTime() - nowMs <= EXPIRING_DAYS * DAY;
        const lastSession = p.total > 0 && p.used === p.total - 1;
        return near || lastSession;
      });

    // برگشته: در بازه دوره‌ی جدید شروع شده و فاصله با پایان دوره‌ی قبلی بیش از ۳۰ روز بوده
    let returned = false;
    if (start && end) {
      const sorted = [...periods].sort((a, b) => a.start - b.start);
      returned = sorted.some((p, i) => {
        if (p.start < start || p.start > end || i === 0) return false;
        const prevEnd = Math.max(...sorted.slice(0, i).map((q) => q.end.getTime()));
        return p.start.getTime() - prevEnd > RETURN_GAP_DAYS * DAY;
      });
    }

    const isNew = Boolean(start && end && m.createdAt >= start && m.createdAt <= end);

    // برای ستون «اعتبار تا» در لیست: دیرترین پایان بین دوره‌های معتبر
    const validUntil = validPeriods.length
      ? new Date(Math.max(...validPeriods.map((p) => p.end.getTime())))
      : null;
    const remainingSessions = validPeriods.length
      ? Math.min(...validPeriods.map((p) => Math.max(0, (p.total || 12) - p.used)))
      : null;

    return {
      id: m.id,
      name: `${m.firstname || ""} ${m.lastname || ""}`.trim() || "بدون نام",
      phone: m.phone || "",
      createdAt: m.createdAt,
      active,
      enrolled,
      hasWorkout,
      hasNutrition,
      lastPresentAt,
      daysSinceLastPresent: lastPresentAt ? Math.floor((nowMs - new Date(lastPresentAt).getTime()) / DAY) : null,
      validUntil,
      remainingSessions,
      lapsed,
      longAbsent,
      expiring,
      returned,
      isNew,
    };
  });
}

/** کدام گروه‌ها این شاگرد را شامل می‌شوند */
const SEGMENT_TESTS = {
  active: (s) => s.active,
  inactive: (s) => !s.active,
  new: (s) => s.isNew,
  lapsed: (s) => s.lapsed,
  longAbsent: (s) => s.longAbsent,
  returned: (s) => s.returned,

  workoutYes: (s) => s.active && s.hasWorkout,
  workoutNo: (s) => s.active && !s.hasWorkout,
  nutritionYes: (s) => s.active && s.hasNutrition,
  nutritionNo: (s) => s.active && !s.hasNutrition,

  comboAll: (s) => s.active && s.hasWorkout && s.hasNutrition,
  comboCW: (s) => s.active && s.hasWorkout && !s.hasNutrition,
  comboCN: (s) => s.active && !s.hasWorkout && s.hasNutrition,
  comboC: (s) => s.active && !s.hasWorkout && !s.hasNutrition,
  comboWN: (s) => !s.active && s.hasWorkout && s.hasNutrition,
  comboW: (s) => !s.active && s.hasWorkout && !s.hasNutrition,
  comboN: (s) => !s.active && !s.hasWorkout && s.hasNutrition,

  followNoNutrition: (s) => s.active && !s.hasNutrition,
  followNoWorkout: (s) => s.active && !s.hasWorkout,
  followNoPlans: (s) => s.active && !s.hasWorkout && !s.hasNutrition,
  followAbsent: (s) => s.longAbsent,
  followExpiring: (s) => s.expiring,
};

export function isValidSegment(key) {
  return Object.prototype.hasOwnProperty.call(SEGMENTS, key);
}

export function segmentMembers(states, key) {
  const test = SEGMENT_TESTS[key];
  return test ? states.filter(test) : [];
}

export function countSegments(states) {
  const counts = {};
  for (const key of Object.keys(SEGMENTS)) counts[key] = segmentMembers(states, key).length;
  return counts;
}

/** ردیف خروجی لیست افراد (فقط چیزهایی که صفحه لازم دارد) */
export function serializeMemberRow(s) {
  return {
    id: s.id,
    name: s.name,
    phone: s.phone,
    active: s.active,
    hasWorkout: s.hasWorkout,
    hasNutrition: s.hasNutrition,
    lastPresentAt: s.lastPresentAt,
    daysSinceLastPresent: s.daysSinceLastPresent,
    validUntil: s.validUntil,
    remainingSessions: s.remainingSessions,
    createdAt: s.createdAt,
  };
}

// ---------------------------------------------------------------------------
// عملکرد در بازه
// ---------------------------------------------------------------------------

const emptyRevenue = () => ({ count: 0, amount: 0, coachShare: 0, clubShare: 0 });

export async function loadRangeStats(prisma, start, end, { returnedCount = 0 } = {}) {
  const [newMembers, attendances, tuitions] = await Promise.all([
    prisma.member.count({ where: { createdAt: { gte: start, lte: end } } }),
    prisma.attendance.findMany({
      where: { date: { gte: start, lte: end }, status: { in: ["PRESENT", "ABSENT", "EXCUSED"] } },
      select: { classId: true, classScheduleId: true, memberScheduleId: true, date: true, status: true },
    }),
    prisma.tuition.findMany({
      where: { deletedAt: null, paidAt: { gte: start, lte: end } },
      select: {
        amount: true,
        installmentNo: true,
        items: { select: { type: true, amount: true, coachShareAmount: true } },
      },
    }),
  ]);

  // جلسه‌ی برگزارشده = یک کلاس در یک ساعت/برنامه‌ی مشخص در یک روز (مستقل از تعداد حاضران)
  const sessionKeys = new Set();
  let present = 0;
  for (const a of attendances) {
    if (a.status === "PRESENT") present += 1;
    const day = startOfDay(a.date).getTime();
    sessionKeys.add(`${a.classId}:${a.classScheduleId ?? `m${a.memberScheduleId ?? 0}`}:${day}`);
  }

  const revenue = { class: emptyRevenue(), workout: emptyRevenue(), nutrition: emptyRevenue() };
  const bucketFor = { CLASS: "class", WORKOUT_PLAN: "workout", NUTRITION_PLAN: "nutrition" };

  for (const t of tuitions) {
    // قسط دوم شهریه یک «فروش جدید» نیست: مبلغ و سهمش شمرده می‌شود ولی در «تعداد» نه.
    const countIncrement = t.installmentNo === 2 ? 0 : 1;

    if (!t.items || t.items.length === 0) {
      // پرداخت قدیمی (قبل از ریز اقلام): کل مبلغ شهریه‌ی کلاس؛ سهم مربی ثبت نشده
      revenue.class.count += countIncrement;
      revenue.class.amount += toNumber(t.amount);
      continue;
    }
    for (const it of t.items) {
      const row = revenue[bucketFor[it.type] || "class"];
      row.count += countIncrement;
      row.amount += toNumber(it.amount);
      row.coachShare += toNumber(it.coachShareAmount);
    }
  }
  for (const row of Object.values(revenue)) row.clubShare = row.amount - row.coachShare;

  const total = Object.values(revenue).reduce(
    (acc, r) => ({
      count: acc.count + r.count,
      amount: acc.amount + r.amount,
      coachShare: acc.coachShare + r.coachShare,
      clubShare: acc.clubShare + r.clubShare,
    }),
    emptyRevenue()
  );

  return {
    newMembers,
    returnedMembers: returnedCount,
    sessions: sessionKeys.size,
    attendanceRecords: attendances.length,
    present,
    attendanceRate: attendances.length ? Math.round((present / attendances.length) * 1000) / 10 : 0,
    revenue,
    total,
  };
}

/** بازه‌ی قبلی هم‌طول، بلافاصله قبل از start (برای مقایسه) */
export function previousRange(start, end) {
  const length = end.getTime() - start.getTime() + 1;
  return { start: new Date(start.getTime() - length), end: new Date(start.getTime() - 1) };
}
