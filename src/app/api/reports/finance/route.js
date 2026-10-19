// src/app/api/reports/finance/route.js
// گزارش مالی کامل باشگاه (فقط ADMIN): درآمد + سهم مربیان + تسویه‌ها + هزینه‌ها + سود
//
// GET /api/reports/finance?start=&end=   (پیش‌فرض: ابتدای ماه جاری تا الان)
//
// تعریف‌ها:
//  • income.net        = جمع مبلغ نهایی شهریه‌ها و فروش برنامه‌ها (بعد از تخفیف) — همان totalAmount گزارش پرداخت‌ها
//  • shares.coach      = سهم مربیان از درآمد این بازه (از ریز اقلام ثبت‌شده)
//  • shares.club       = income.net − shares.coach
//  • profit.operating  = shares.club − جمع هزینه‌ها        → «سود واقعی باشگاه»
//  • profit.cashNet    = income.net − تسویه‌ها − هزینه‌ها   → «تغییر نقدینگی بازه»
//      (تسویه‌ی یک بازه ممکن است بابت درآمد بازه‌های قبل باشد؛ برای همین دو عدد فرق دارند)
//  • coachLiability    = وضعیت «بدهی باشگاه به مربیان» تا امروز (تجمعی، مستقل از بازه)
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  EXPENSE_CATEGORY_LABELS,
  OUTFLOW_METHOD_LABELS,
  dateWhere,
  getCoachBalances,
  isPlanSale,
  monthKey,
  paymentCoachShare,
  parseRange,
  sumBalances,
  toNumber,
} from "@/lib/finance";

export async function GET(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const range = parseRange(searchParams, { defaultToMonth: true });
    if (range.error) return apiError(range.error, 400);
    const { start, end } = range;

    const [tuitions, payouts, expenses, balances] = await Promise.all([
      prisma.tuition.findMany({
        where: { deletedAt: null, ...dateWhere("paidAt", start, end) },
        select: {
          classId: true,
          amount: true,
          discountAmount: true,
          discountCoachAmount: true,
          paymentMethod: true,
          paidAt: true,
          items: { select: { type: true, coachShareAmount: true } },
        },
      }),
      prisma.coachPayout.findMany({
        where: { deletedAt: null, ...dateWhere("paidAt", start, end) },
        select: { amount: true, paidAt: true, paymentMethod: true },
      }),
      prisma.expense.findMany({
        where: { deletedAt: null, ...dateWhere("expenseDate", start, end) },
        select: { amount: true, expenseDate: true, category: true, paymentMethod: true },
      }),
      getCoachBalances(prisma, { start, end }),
    ]);

    // ---------- درآمد ----------
    let incomeNet = 0;
    let discount = 0;
    let coachDiscount = 0;
    let coachShareTotal = 0;
    let legacyPaymentCount = 0;
    const incomeByMethod = { CASH: 0, POS: 0, ONLINE: 0 };

    const emptySection = () => ({ count: 0, amount: 0, coachShare: 0, clubShare: 0 });
    const sections = { class: emptySection(), plan: emptySection() };

    const trend = new Map();
    const bucket = (date) => {
      const key = monthKey(date);
      if (!key) return null;
      if (!trend.has(key)) {
        trend.set(key, { key, income: 0, coachShare: 0, payouts: 0, expenses: 0 });
      }
      return trend.get(key);
    };

    for (const t of tuitions) {
      const amount = toNumber(t.amount);
      const share = paymentCoachShare(t);

      incomeNet += amount;
      discount += toNumber(t.discountAmount);
      coachDiscount += toNumber(t.discountCoachAmount);
      coachShareTotal += share;
      if (!t.items || t.items.length === 0) legacyPaymentCount += 1;
      if (incomeByMethod[t.paymentMethod] !== undefined) incomeByMethod[t.paymentMethod] += amount;

      const section = isPlanSale(t) ? sections.plan : sections.class;
      section.count += 1;
      section.amount += amount;
      section.coachShare += share;

      const b = bucket(t.paidAt);
      if (b) {
        b.income += amount;
        b.coachShare += share;
      }
    }
    sections.class.clubShare = sections.class.amount - sections.class.coachShare;
    sections.plan.clubShare = sections.plan.amount - sections.plan.coachShare;

    const clubShareTotal = incomeNet - coachShareTotal;

    // ---------- تسویه‌ها ----------
    let payoutsTotal = 0;
    const payoutsByMethod = {};
    for (const p of payouts) {
      const amount = toNumber(p.amount);
      payoutsTotal += amount;
      payoutsByMethod[p.paymentMethod] = (payoutsByMethod[p.paymentMethod] || 0) + amount;
      const b = bucket(p.paidAt);
      if (b) b.payouts += amount;
    }

    // ---------- هزینه‌ها ----------
    let expensesTotal = 0;
    const expensesByCategoryMap = new Map();
    const expensesByMethod = {};
    for (const e of expenses) {
      const amount = toNumber(e.amount);
      expensesTotal += amount;
      expensesByMethod[e.paymentMethod] = (expensesByMethod[e.paymentMethod] || 0) + amount;

      const row = expensesByCategoryMap.get(e.category) || {
        category: e.category,
        label: EXPENSE_CATEGORY_LABELS[e.category] || e.category,
        amount: 0,
        count: 0,
      };
      row.amount += amount;
      row.count += 1;
      expensesByCategoryMap.set(e.category, row);

      const b = bucket(e.expenseDate);
      if (b) b.expenses += amount;
    }
    const expensesByCategory = [...expensesByCategoryMap.values()]
      .sort((a, b) => b.amount - a.amount)
      .map((row) => ({
        ...row,
        percent: expensesTotal ? Math.round((row.amount / expensesTotal) * 1000) / 10 : 0,
      }));

    // ---------- روند ماهانه ----------
    const monthlyTrend = [...trend.values()]
      .sort((a, b) => a.key.localeCompare(b.key))
      .map((m) => {
        const clubShare = m.income - m.coachShare;
        return {
          ...m,
          clubShare,
          operatingProfit: clubShare - m.expenses,
          cashNet: m.income - m.payouts - m.expenses,
        };
      });

    // ---------- صندوق نقدی (فقط CASH) ----------
    const cashIn = incomeByMethod.CASH;
    const cashPayouts = payoutsByMethod.CASH || 0;
    const cashExpenses = expensesByMethod.CASH || 0;

    return apiSuccess({
      period: { start, end },
      summary: {
        income: {
          net: incomeNet,
          gross: incomeNet + discount,
          discount,
          coachDiscount,
          clubDiscount: discount - coachDiscount,
          paymentCount: tuitions.length,
          legacyPaymentCount,
          byMethod: incomeByMethod,
        },
        shares: { coach: coachShareTotal, club: clubShareTotal },
        outflow: {
          coachPayouts: payoutsTotal,
          payoutCount: payouts.length,
          expenses: expensesTotal,
          expenseCount: expenses.length,
          total: payoutsTotal + expensesTotal,
        },
        profit: {
          operating: clubShareTotal - expensesTotal,
          cashNet: incomeNet - payoutsTotal - expensesTotal,
        },
        cashbox: {
          cashIn,
          cashPayouts,
          cashExpenses,
          net: cashIn - cashPayouts - cashExpenses,
        },
        coachLiability: sumBalances(balances),
      },
      sections,
      expensesByCategory,
      payoutsByMethod: Object.entries(payoutsByMethod).map(([method, amount]) => ({
        method,
        label: OUTFLOW_METHOD_LABELS[method] || method,
        amount,
      })),
      expensesByMethod: Object.entries(expensesByMethod).map(([method, amount]) => ({
        method,
        label: OUTFLOW_METHOD_LABELS[method] || method,
        amount,
      })),
      byCoach: balances,
      monthlyTrend,
    });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت گزارش مالی.", "GET /api/reports/finance error:");
  }
}
