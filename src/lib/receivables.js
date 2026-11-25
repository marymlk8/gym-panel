// src/lib/receivables.js
// «بدهکاران و مهلت‌های پرداخت»: یک منبع برای
//   • لیست جدای بدهکاران در بخش «شهریه و پرداخت‌ها» (/payments/debtors)
//   • خلاصه‌ی مطالبات در گزارش مالی (/api/reports/finance)
// تا عدد لیست و گزارش هیچ‌وقت ناهمگون نشود.
//
// دو نوع مطالبه:
//   1) مهلت پرداخت (GRACE): شاگرد با مهلت در کلاس شرکت کرده ولی شهریه‌ی جدید را نداده.
//      مبلغ دقیق ثبت نشده؛ «برآورد» = قیمت کلاس (tuitionAmount، پیش از تخفیف). جزو درآمد نیست.
//   2) قسط دوم (INSTALLMENT): قسط پرداخت‌نشده‌ی یک طرح قسطی؛ مبلغ دقیق است.
//
// منطق دسته‌بندی بدون Prisma است تا جداگانه تست شود؛ فقط loadReceivables به پایگاه داده می‌رود.

import { getInstallmentState } from "@/lib/installments";

const DAY_MS = 24 * 60 * 60 * 1000;

export const RECEIVABLE_STATUS_LABELS = {
  GRACE: "در مهلت پرداخت",
  GRACE_EXPIRED: "مهلت تمام شد، پرداخت نشده",
  INSTALLMENT_PENDING: "قسط دوم (هنوز سررسید نشده)",
  INSTALLMENT_OVERDUE: "قسط معوق (در مهلت)",
  INSTALLMENT_BLOCKED: "قسط معوق (حضور بسته)",
};

const toNum = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const fullName = (m) => `${m?.firstname || ""} ${m?.lastname || ""}`.trim();

/** تعداد روزِ کامل از a تا b (b دیرتر باشد مثبت می‌شود) */
export function daysBetween(a, b) {
  return Math.floor((new Date(b).getTime() - new Date(a).getTime()) / DAY_MS);
}

/**
 * یک دوره‌ی مهلت‌دارِ پرداخت‌نشده → یک ردیف بدهکاری.
 * segment برای پیگیری:
 *   ACTIVE      هنوز در مهلت است
 *   LEFT_UNPAID مهلتش تمام شده، قبلاً حداقل یک جلسه رفته ولی پرداخت نکرده (مهم‌ترین گروه پیگیری)
 *   NEVER_CAME  مهلتش تمام شده و حتی یک جلسه هم نیامده
 */
export function buildGraceItem({ period, member, cls, enrolled = true, lastAttendanceAt = null, now = new Date() }) {
  const graceUntil = new Date(period.graceUntil);
  const expired = graceUntil.getTime() <= now.getTime();
  const used = toNum(period.usedSessions);

  return {
    key: `grace-${period.id}`,
    kind: "GRACE",
    status: expired ? "GRACE_EXPIRED" : "GRACE",
    segment: !expired ? "ACTIVE" : used > 0 ? "LEFT_UNPAID" : "NEVER_CAME",
    memberId: period.memberId,
    memberName: fullName(member),
    phone: member?.phone || "",
    classId: period.classId,
    classTitle: cls?.title || "بدون کلاس",
    coachName: fullName(cls?.coach),
    enrolled: Boolean(enrolled),
    usedSessions: used,
    totalSessions: toNum(period.totalSessions),
    amount: toNum(cls?.tuitionAmount),
    amountIsEstimate: true,
    startedAt: period.startDate ? new Date(period.startDate).toISOString() : null,
    dueDate: graceUntil.toISOString(),
    daysOverdue: expired ? Math.max(0, daysBetween(graceUntil, now)) : 0,
    daysLeft: expired ? 0 : Math.max(0, Math.ceil((graceUntil.getTime() - now.getTime()) / DAY_MS)),
    lastAttendanceAt: lastAttendanceAt ? new Date(lastAttendanceAt).toISOString() : null,
    daysSinceLastAttendance: lastAttendanceAt ? Math.max(0, daysBetween(lastAttendanceAt, now)) : null,
  };
}

/** یک طرح قسطی فعال → یک ردیف بدهکاری (یا null اگر مطالبه‌ای نیست) */
export function buildInstallmentItem({ plan, member, cls, enrolled = true, now = new Date() }) {
  const state = getInstallmentState(plan, now);
  if (state !== "PENDING" && state !== "OVERDUE" && state !== "BLOCKED") return null;

  const due = new Date(plan.dueDate);
  const status = state === "PENDING" ? "INSTALLMENT_PENDING" : state === "OVERDUE" ? "INSTALLMENT_OVERDUE" : "INSTALLMENT_BLOCKED";

  return {
    key: `installment-${plan.id}`,
    kind: "INSTALLMENT",
    status,
    segment: state === "PENDING" ? "ACTIVE" : "OVERDUE",
    memberId: plan.memberId,
    memberName: fullName(member),
    phone: member?.phone || "",
    classId: plan.classId,
    classTitle: cls?.title || "بدون کلاس",
    coachName: fullName(cls?.coach),
    enrolled: Boolean(enrolled),
    usedSessions: null,
    totalSessions: null,
    amount: toNum(plan.secondAmount),
    amountIsEstimate: false,
    startedAt: null,
    dueDate: due.toISOString(),
    daysOverdue: state === "PENDING" ? 0 : Math.max(0, daysBetween(due, now)),
    daysLeft: state === "PENDING" ? Math.max(0, Math.ceil((due.getTime() - now.getTime()) / DAY_MS)) : 0,
    lastAttendanceAt: null,
    daysSinceLastAttendance: null,
  };
}

/** معوق‌ها و مهلت‌تمام‌شده‌ها اول (بیشترین روز تأخیر اول)، بعد بقیه با نزدیک‌ترین سررسید */
export function sortReceivables(items) {
  const overdue = (i) => i.status === "GRACE_EXPIRED" || i.status === "INSTALLMENT_OVERDUE" || i.status === "INSTALLMENT_BLOCKED";
  return [...items].sort((a, b) => {
    const ao = overdue(a);
    const bo = overdue(b);
    if (ao !== bo) return ao ? -1 : 1;
    if (ao) return b.daysOverdue - a.daysOverdue;
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  });
}

/** خلاصه برای کارت‌ها و گزارش مالی */
export function summarizeReceivables(items) {
  const grace = {
    count: 0, // همه‌ی مهلت‌گیرنده‌های پرداخت‌نشده
    activeCount: 0, // هنوز در مهلت
    expiredCount: 0, // مهلت تمام‌شده
    leftUnpaidCount: 0, // مهلت تمام‌شده و حداقل یک جلسه رفته
    neverCameCount: 0, // مهلت تمام‌شده و هیچ جلسه‌ای نیامده
    estimatedAmount: 0, // برآورد: قیمت کلاس‌ها
    expiredEstimatedAmount: 0,
    sessionsUsedUnpaid: 0, // جلسه‌هایی که بدون پرداخت استفاده شده
  };
  const installments = { count: 0, amount: 0, overdueCount: 0, overdueAmount: 0 };

  for (const i of items) {
    if (i.kind === "GRACE") {
      grace.count += 1;
      grace.estimatedAmount += i.amount;
      grace.sessionsUsedUnpaid += i.usedSessions || 0;
      if (i.status === "GRACE_EXPIRED") {
        grace.expiredCount += 1;
        grace.expiredEstimatedAmount += i.amount;
        if (i.segment === "LEFT_UNPAID") grace.leftUnpaidCount += 1;
        else grace.neverCameCount += 1;
      } else {
        grace.activeCount += 1;
      }
    } else {
      installments.count += 1;
      installments.amount += i.amount;
      if (i.status !== "INSTALLMENT_PENDING") {
        installments.overdueCount += 1;
        installments.overdueAmount += i.amount;
      }
    }
  }

  return { grace, installments, totalCount: grace.count + installments.count };
}

/**
 * خواندن از پایگاه داده.
 * @returns { items, summary }   items مرتب‌شده
 */
export async function loadReceivables(prisma, now = new Date()) {
  const memberSelect = { select: { id: true, firstname: true, lastname: true, phone: true } };
  const classSelect = {
    select: {
      id: true,
      title: true,
      tuitionAmount: true,
      coach: { select: { firstname: true, lastname: true } },
    },
  };

  const [gracePeriods, plans] = await Promise.all([
    prisma.tuitionPeriod.findMany({
      where: { tuitionId: null, graceUntil: { not: null } },
      select: {
        id: true,
        memberId: true,
        classId: true,
        startDate: true,
        graceUntil: true,
        usedSessions: true,
        totalSessions: true,
        member: memberSelect,
        class: classSelect,
      },
    }),
    prisma.tuitionInstallmentPlan.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        memberId: true,
        classId: true,
        secondAmount: true,
        dueDate: true,
        member: memberSelect,
        class: classSelect,
      },
    }),
  ]);

  const memberIds = [...new Set([...gracePeriods, ...plans].map((x) => x.memberId))];
  const periodIds = gracePeriods.map((p) => p.id);

  const [enrollments, lastAttendance] = await Promise.all([
    memberIds.length
      ? prisma.enrollment.findMany({
          where: { memberId: { in: memberIds } },
          select: { memberId: true, classId: true, isActive: true },
        })
      : [],
    periodIds.length
      ? prisma.attendance.groupBy({
          by: ["tuitionPeriodId"],
          where: { tuitionPeriodId: { in: periodIds }, status: "PRESENT" },
          _max: { date: true },
        })
      : [],
  ]);

  const enrolledByKey = new Map(enrollments.map((e) => [`${e.memberId}:${e.classId}`, e.isActive !== false]));
  const lastByPeriod = new Map(lastAttendance.map((a) => [a.tuitionPeriodId, a._max?.date || null]));

  const items = [];
  for (const period of gracePeriods) {
    items.push(
      buildGraceItem({
        period,
        member: period.member,
        cls: period.class,
        enrolled: enrolledByKey.get(`${period.memberId}:${period.classId}`) ?? false,
        lastAttendanceAt: lastByPeriod.get(period.id) || null,
        now,
      })
    );
  }
  for (const plan of plans) {
    const item = buildInstallmentItem({
      plan,
      member: plan.member,
      cls: plan.class,
      enrolled: enrolledByKey.get(`${plan.memberId}:${plan.classId}`) ?? false,
      now,
    });
    if (item) items.push(item);
  }

  const sorted = sortReceivables(items);
  return { items: sorted, summary: summarizeReceivables(sorted) };
}
