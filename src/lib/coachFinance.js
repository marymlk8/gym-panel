// src/lib/coachFinance.js
// صورت‌حساب مالیِ «خودِ مربی» برای پنل /coach/finance.
//
// قانون‌ها (هماهنگ با lib/finance.js و گزارش‌های ادمین):
//  • مانده = جمع سهم مربی از پرداخت‌های حذف‌نشده − جمع تسویه‌های حذف‌نشده (تجمعی، از ابتدا).
//  • «شهریه‌ی کلاس» و «فروش برنامه» دو جدول جدا هستند (همان تفکیک صفحه‌ی پرداخت‌ها).
//  • فقط داده‌ی خودِ مربی برمی‌گردد: سهم باشگاه، یادداشت داخلی تسویه و کاربر ثبت‌کننده عمداً حذف شده‌اند.
//  • پرداخت قدیمی بدون ریز اقلام یا ردیفی که درصدش تعریف نشده، سهمش صفر حساب می‌شود؛
//    اینجا با پرچم shareUndefined علامت می‌خورد تا مربی «صفر بی‌دلیل» نبیند.

import {
  OUTFLOW_METHOD_LABELS,
  dateWhere,
  fullName,
  getCoachBalances,
  isPlanSale,
  monthKey,
  toNumber,
} from "@/lib/finance";
import { ITEM_TYPE_LABELS } from "@/lib/tuitionShare";

export const STATEMENT_ROW_LIMIT = 200;

function planTitleOf(tuition, item) {
  const periods = tuition.tuitionPeriods || [];
  if (item.type === "WORKOUT_PLAN") {
    return item.workoutPlan?.title || periods.flatMap((p) => p.workoutPlans || [])[0]?.title || null;
  }
  if (item.type === "NUTRITION_PLAN") {
    return item.nutritionPlan?.title || periods.flatMap((p) => p.nutritionPlans || [])[0]?.title || null;
  }
  return null;
}

function toRow(t) {
  const items = (t.items || []).map((it) => ({
    type: it.type,
    label: ITEM_TYPE_LABELS[it.type] || "—",
    amount: toNumber(it.amount),
    sharePercent: it.sharePercent == null ? null : Number(it.sharePercent),
    coachShare: toNumber(it.coachShareAmount),
    planTitle: planTitleOf(t, it),
  }));

  return {
    id: t.id,
    paidAt: t.paidAt,
    memberId: t.member?.id ?? null,
    memberName: fullName(t.member),
    classTitle: t.class?.title ?? null,
    amount: toNumber(t.amount),
    coachDiscount: toNumber(t.discountCoachAmount),
    coachShare: items.reduce((sum, it) => sum + it.coachShare, 0),
    items,
    shareUndefined: items.length === 0 || items.some((it) => it.sharePercent === null),
  };
}

function summarize(rows) {
  return rows.reduce(
    (acc, r) => {
      acc.count += 1;
      acc.amount += r.amount;
      acc.coachShare += r.coachShare;
      return acc;
    },
    { count: 0, amount: 0, coachShare: 0 }
  );
}

/**
 * @param {import("@prisma/client").PrismaClient} db
 * @param {{ coachId: number, start?: Date|null, end?: Date|null }} args
 */
export async function getCoachStatement(db, { coachId, start = null, end = null }) {
  const [balances, tuitions, payouts] = await Promise.all([
    getCoachBalances(db, { coachId, start, end }),
    db.tuition.findMany({
      where: { coachId, deletedAt: null, ...dateWhere("paidAt", start, end) },
      orderBy: [{ paidAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        classId: true,
        amount: true,
        discountCoachAmount: true,
        paidAt: true,
        member: { select: { id: true, firstname: true, lastname: true } },
        class: { select: { id: true, title: true } },
        items: {
          select: {
            type: true,
            amount: true,
            sharePercent: true,
            coachShareAmount: true,
            workoutPlan: { select: { title: true } },
            nutritionPlan: { select: { title: true } },
          },
        },
        tuitionPeriods: {
          select: {
            workoutPlans: { select: { title: true } },
            nutritionPlans: { select: { title: true } },
          },
        },
      },
    }),
    db.coachPayout.findMany({
      where: { coachId, deletedAt: null, ...dateWhere("paidAt", start, end) },
      orderBy: [{ paidAt: "desc" }, { id: "desc" }],
      // عمداً بدون note و createdBy: یادداشت داخلی مدیر به مربی نمایش داده نمی‌شود.
      select: { id: true, amount: true, paidAt: true, paymentMethod: true, referenceCode: true },
    }),
  ]);

  const classRows = [];
  const planRows = [];
  for (const t of tuitions) {
    const row = toRow(t);
    // طبقه‌بندی دقیقاً مثل گزارش ادمین: خرید مستقل برنامه = «فروش برنامه»، بقیه = «شهریه»
    (isPlanSale(t) ? planRows : classRows).push(row);
  }

  const payoutRows = payouts.map((p) => ({
    id: p.id,
    amount: toNumber(p.amount),
    paidAt: p.paidAt,
    paymentMethod: p.paymentMethod,
    paymentMethodLabel: OUTFLOW_METHOD_LABELS[p.paymentMethod] || "—",
    referenceCode: p.referenceCode || null,
  }));

  // روند ماهانه (ماه شمسی) در بازه‌ی انتخابی
  const monthly = new Map();
  const bump = (key, field, value) => {
    if (!key) return;
    const row = monthly.get(key) || { key, earned: 0, paid: 0 };
    row[field] += value;
    monthly.set(key, row);
  };
  for (const r of [...classRows, ...planRows]) bump(monthKey(r.paidAt), "earned", r.coachShare);
  for (const p of payoutRows) bump(monthKey(p.paidAt), "paid", p.amount);

  const summary = balances[0] || {
    coachId,
    earned: 0,
    paid: 0,
    balance: 0,
    status: "SETTLED",
    earnedInPeriod: 0,
    paidInPeriod: 0,
    payoutCount: 0,
    lastPayoutAt: null,
  };

  return {
    summary: {
      earned: summary.earned,
      paid: summary.paid,
      balance: summary.balance,
      status: summary.status,
      earnedInPeriod: summary.earnedInPeriod,
      paidInPeriod: summary.paidInPeriod,
      payoutCount: summary.payoutCount,
      lastPayoutAt: summary.lastPayoutAt,
    },
    classPayments: {
      total: summarize(classRows),
      rows: classRows.slice(0, STATEMENT_ROW_LIMIT),
      truncated: classRows.length > STATEMENT_ROW_LIMIT,
    },
    planSales: {
      total: summarize(planRows),
      rows: planRows.slice(0, STATEMENT_ROW_LIMIT),
      truncated: planRows.length > STATEMENT_ROW_LIMIT,
    },
    payouts: {
      total: {
        count: payoutRows.length,
        amount: payoutRows.reduce((sum, p) => sum + p.amount, 0),
      },
      rows: payoutRows.slice(0, STATEMENT_ROW_LIMIT),
      truncated: payoutRows.length > STATEMENT_ROW_LIMIT,
    },
    monthly: [...monthly.values()].sort((a, b) => b.key.localeCompare(a.key)),
    undefinedShareCount: [...classRows, ...planRows].filter((r) => r.shareUndefined).length,
  };
}
