import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { ITEM_TYPE_LABELS } from "@/lib/tuitionShare";
import {
  dateWhere,
  fullName,
  isPlanSale,
  monthKey,
  parseRange,
  paymentCoachShare,
  toNumber,
} from "@/lib/finance";

const PAYMENT_METHOD_LABELS = {
  CASH: "نقدی",
  POS: "کارتخوان",
  ONLINE: "آنلاین",
};

const CLASS_TYPE_LABELS = {
  PRIVATE: "خصوصی",
  SEMI_PRIVATE: "نیمه‌خصوصی",
  GROUP: "گروهی",
};


// نام برنامه‌ی خریداری‌شده برای هر ریز اقلام (یا null اگر هنوز اختصاص نیافته)
function planTitleOf(payment, item) {
  const periods = payment.tuitionPeriods || [];
  if (item.type === "WORKOUT_PLAN") {
    return item.workoutPlan?.title || periods.flatMap((x) => x.workoutPlans || [])[0]?.title || null;
  }
  if (item.type === "NUTRITION_PLAN") {
    return item.nutritionPlan?.title || periods.flatMap((x) => x.nutritionPlans || [])[0]?.title || null;
  }
  return null;
}

function round(value, digits = 1) {
  return Number(Number(value || 0).toFixed(digits));
}

export async function GET(request) {
  // ۱. بررسی دسترسی ادمین (و اگر خواستی RECEPTION)
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);

    const coachIdParam = searchParams.get("coachId");
    const classIdParam = searchParams.get("classId");
    const classType = searchParams.get("classType");
    const paymentMethod = searchParams.get("paymentMethod");

    // همان پارسر بازه‌ی گزارش مالی (end تا پایان همان روز؛ پیش‌فرض: ابتدای ماه تا الان)
    const range = parseRange(searchParams, { defaultToMonth: true });
    if (range.error) {
      return NextResponse.json({ error: range.error }, { status: 400 });
    }
    const { start: startDate, end: endDate } = range;

    const coachId = coachIdParam ? Number(coachIdParam) : null;
    const classId = classIdParam ? Number(classIdParam) : null;

    // شرط‌های فیلتر
    const where = {
      ...dateWhere("paidAt", startDate, endDate),
      deletedAt: null,
      ...(Number.isInteger(coachId) && coachId > 0 ? { coachId } : {}),
      ...(Number.isInteger(classId) && classId > 0 ? { classId } : {}),
      ...(classType && CLASS_TYPE_LABELS[classType]
        ? { class: { type: classType } }
        : {}),
      ...(paymentMethod && PAYMENT_METHOD_LABELS[paymentMethod]
        ? { paymentMethod }
        : {}),
    };

    const [payments, coaches, classes] = await Promise.all([
      prisma.tuition.findMany({
        where,
        orderBy: { paidAt: "desc" },
        select: {
          id: true,
          memberId: true,
          coachId: true,
          classId: true,
          amount: true,
          discountAmount: true,
          discountCoachAmount: true,
          installmentNo: true,
          installmentPlan: { select: { id: true, status: true, totalAmount: true, secondAmount: true, dueDate: true } },
          items: {
            select: {
              type: true,
              amount: true,
              sharePercent: true,
              coachShareAmount: true,
              workoutPlan: { select: { id: true, title: true } },
              nutritionPlan: { select: { id: true, title: true } },
            },
          },
          tuitionPeriods: {
            select: {
              workoutPlans: { select: { id: true, title: true } },
              nutritionPlans: { select: { id: true, title: true } },
            },
          },
          discountCode: {
            select: {
              id: true,
              code: true,
              bearer: true,
              coachSharePercent: true,
              coachId: true,
              coach: { select: { id: true, firstname: true, lastname: true } },
            },
          },
          paymentMethod: true,
          paidAt: true,
          member: {
            select: { id: true, firstname: true, lastname: true },
          },
          coach: {
            select: { id: true, firstname: true, lastname: true },
          },
          class: {
            select: { id: true, title: true, type: true },
          },
        },
      }),
      prisma.coach.findMany({
        select: { id: true, firstname: true, lastname: true },
      }),
      prisma.class.findMany({
        select: { id: true, title: true, type: true, coachId: true },
      }),
    ]);

    // محاسبات خلاصه
    const totalAmount = payments.reduce(
      (sum, p) => sum + toNumber(p.amount),
      0
    );
    const paymentCount = payments.length;

    // تخفیف‌ها: amount مبلغ نهایی پرداخت‌شده است، پس مبلغ قبل از تخفیف = amount + discountAmount
    const totalDiscount = payments.reduce(
      (sum, p) => sum + toNumber(p.discountAmount),
      0
    );
    const totalCoachDiscount = payments.reduce(
      (sum, p) => sum + toNumber(p.discountCoachAmount),
      0
    );
    const totalClubDiscount = totalDiscount - totalCoachDiscount;
    const grossAmount = totalAmount + totalDiscount;
    // قسط دوم همان کد تخفیف قسط اول را دارد؛ «تعداد استفاده» فقط یک بار شمرده می‌شود.
    const isSecondInstallment = (p) => p.installmentNo === 2;
    const discountedCount = payments.filter(
      (p) => toNumber(p.discountAmount) > 0 && !isSecondInstallment(p)
    ).length;

    const byDiscountCodeMap = new Map();
    for (const payment of payments) {
      const discount = toNumber(payment.discountAmount);
      if (discount <= 0) continue;
      const label = payment.discountCode?.code || "بدون کد";
      if (!byDiscountCodeMap.has(label)) {
        byDiscountCodeMap.set(label, {
          code: label,
          bearer: payment.discountCode?.bearer || "CLUB",
          coachSharePercent: payment.discountCode?.coachSharePercent || 0,
          ownerCoachId: payment.discountCode?.coachId ?? null,
          ownerCoachName: payment.discountCode?.coach ? fullName(payment.discountCode.coach) : null,
          usageCount: 0,
          totalDiscount: 0,
          coachDiscount: 0,
          clubDiscount: 0,
        });
      }
      const row = byDiscountCodeMap.get(label);
      const coachPart = toNumber(payment.discountCoachAmount);
      if (!isSecondInstallment(payment)) row.usageCount += 1;
      row.totalDiscount += discount;
      row.coachDiscount += coachPart;
      row.clubDiscount += discount - coachPart;
    }
    const byDiscountCode = [...byDiscountCodeMap.values()].sort(
      (a, b) => b.totalDiscount - a.totalDiscount
    );
    const averagePayment = paymentCount ? totalAmount / paymentCount : 0;

    // ------------------------------------------------------
    // سهم مربی و سهم آموزشگاه (از ریز اقلام ثبت‌شده‌ی هر پرداخت؛ snapshot لحظه‌ی ثبت)
    //  • پرداخت‌های قدیمی بدون ریز اقلام: سهم مربی تعریف‌نشده → صفر
    //  • ردیف با sharePercent = null: درصد برای مربی تعریف نشده بود → صفر
    // ------------------------------------------------------
    const totalCoachShare = payments.reduce((sum, p) => sum + paymentCoachShare(p), 0);
    const totalClubShare = totalAmount - totalCoachShare;

    const byType = Object.fromEntries(
      Object.keys(ITEM_TYPE_LABELS).map((type) => [
        type,
        { type, label: ITEM_TYPE_LABELS[type], amount: 0, coachShare: 0, count: 0 },
      ])
    );
    let legacyPaymentCount = 0; // پرداخت بدون ریز اقلام
    let undefinedShareItemCount = 0; // ردیف بدون درصد سهم

    for (const payment of payments) {
      if (!payment.items || payment.items.length === 0) {
        legacyPaymentCount += 1;
        continue;
      }
      for (const item of payment.items) {
        const row = byType[item.type];
        if (!row) continue;
        row.amount += toNumber(item.amount);
        row.coachShare += toNumber(item.coachShareAmount);
        row.count += 1;
        if (item.sharePercent === null || item.sharePercent === undefined) {
          undefinedShareItemCount += 1;
        }
      }
    }

    const paymentMethods = {
      CASH: { amount: 0, count: 0 },
      POS: { amount: 0, count: 0 },
      ONLINE: { amount: 0, count: 0 },
    };

    for (const payment of payments) {
      const method = payment.paymentMethod;
      if (paymentMethods[method]) {
        paymentMethods[method].amount += toNumber(payment.amount);
        paymentMethods[method].count += 1;
      }
    }

    // روند درآمدی
    const revenueMap = new Map();
    for (const payment of payments) {
      const key = monthKey(payment.paidAt);
      if (!key) continue;
      revenueMap.set(key, (revenueMap.get(key) || 0) + toNumber(payment.amount));
    }

    const revenueTrend = [...revenueMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, amount]) => ({ key, amount }));

    // تفکیک مربی
    const byCoachMap = new Map();
    for (const payment of payments) {
      const id = payment.coachId;
      if (!id) continue;
      if (!byCoachMap.has(id)) {
        byCoachMap.set(id, {
          coachId: id,
          coachName: fullName(payment.coach),
          totalAmount: 0,
          coachDiscount: 0,
          coachShare: 0,
          paymentCount: 0,
        });
      }
      const row = byCoachMap.get(id);
      row.coachShare += paymentCoachShare(payment);
      row.coachDiscount += toNumber(payment.discountCoachAmount);
      row.totalAmount += toNumber(payment.amount);
      row.paymentCount += 1;
    }

    const byCoach = [...byCoachMap.values()]
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .map((row) => ({
        ...row,
        clubShare: row.totalAmount - row.coachShare,
        sharePercent: totalAmount ? round((row.totalAmount / totalAmount) * 100, 1) : 0,
      }));

    // تفکیک کلاس
    const byClassMap = new Map();
    for (const payment of payments) {
      if (isPlanSale(payment)) continue; // فروش برنامه جزو «درآمد کلاس‌ها» نیست
      const id = payment.classId;
            if (!byClassMap.has(id)) {
        const rawType = payment.class?.type ? String(payment.class.type).toUpperCase() : "";

        byClassMap.set(id, {
          classId: id,
          className: payment.class?.title || "بدون کلاس",
          classType: payment.class?.type || null,
          classTypeLabel: CLASS_TYPE_LABELS[rawType] || payment.class?.type || "—",
          coachName: fullName(payment.coach),
          totalAmount: 0,
          paymentCount: 0,
        });
      }

      const row = byClassMap.get(id);
      row.totalAmount += toNumber(payment.amount);
      row.paymentCount += 1;
    }

    const byClass = [...byClassMap.values()]
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .map((row) => ({
        ...row,
        sharePercent: totalAmount ? round((row.totalAmount / totalAmount) * 100, 1) : 0,
      }));

    // خلاصه‌ی جدا برای شهریه‌ها و فروش برنامه‌ها
    const sectionSummary = (list) => {
      const amount = list.reduce((sum, p) => sum + toNumber(p.amount), 0);
      const coachShare = list.reduce((sum, p) => sum + paymentCoachShare(p), 0);
      const methods = { CASH: 0, POS: 0, ONLINE: 0 };
      for (const p of list) {
        if (methods[p.paymentMethod] !== undefined) methods[p.paymentMethod] += toNumber(p.amount);
      }
      return {
        count: list.length,
        totalAmount: amount,
        totalDiscount: list.reduce((sum, p) => sum + toNumber(p.discountAmount), 0),
        coachShare,
        clubShare: amount - coachShare,
        methods,
      };
    };
    const planSales = payments.filter(isPlanSale);
    const classPayments = payments.filter((p) => !isPlanSale(p));
    const sections = { class: sectionSummary(classPayments), plan: sectionSummary(planSales) };

    // سطرهای جدول
    const paymentRows = payments.map((payment) => ({
      id: payment.id,
      kind: isPlanSale(payment) ? "PLAN" : "CLASS",
      planItems: isPlanSale(payment)
        ? payment.items.map((item) => ({
            type: item.type,
            label: ITEM_TYPE_LABELS[item.type] || item.type,
            title: planTitleOf(payment, item),
          }))
        : [],
      memberId: payment.memberId,
      memberName: fullName(payment.member),
      coachId: payment.coachId,
      coachName: fullName(payment.coach),
      classId: payment.classId,
      className: payment.class?.title || null,
      classType: payment.class?.type || null,
      classTypeLabel: CLASS_TYPE_LABELS[payment.class?.type] || "—",
      paymentMethod: payment.paymentMethod,
      paymentMethodLabel: PAYMENT_METHOD_LABELS[payment.paymentMethod] || "—",
      amount: toNumber(payment.amount),
      discountAmount: toNumber(payment.discountAmount),
      discountCoachAmount: toNumber(payment.discountCoachAmount),
      discountClubAmount: toNumber(payment.discountAmount) - toNumber(payment.discountCoachAmount),
      discountCode: payment.discountCode?.code || null,
      discountCodeOwnerName: payment.discountCode?.coach ? fullName(payment.discountCode.coach) : null,
      discountCodeBearer: payment.discountCode?.bearer || null,
      originalAmount: toNumber(payment.amount) + toNumber(payment.discountAmount),
      coachShareAmount: paymentCoachShare(payment),
      clubShareAmount: toNumber(payment.amount) - paymentCoachShare(payment),
      items: (payment.items || []).map((item) => ({
        type: item.type,
        label: ITEM_TYPE_LABELS[item.type] || item.type,
        amount: toNumber(item.amount),
        sharePercent: item.sharePercent === null || item.sharePercent === undefined ? null : Number(item.sharePercent),
        coachShareAmount: toNumber(item.coachShareAmount),
      })),
      installment: payment.installmentNo
        ? {
            no: payment.installmentNo,
            count: 2,
            planStatus: payment.installmentPlan?.status || null,
            courseTotal: toNumber(payment.installmentPlan?.totalAmount),
            secondAmount: toNumber(payment.installmentPlan?.secondAmount),
            dueDate: payment.installmentPlan?.dueDate || null,
          }
        : null,
      paidAt: payment.paidAt,
    }));

    return NextResponse.json({
      summary: {
        totalAmount,
        grossAmount,
        totalDiscount,
        totalCoachDiscount,
        totalClubDiscount,
        discountedCount,
        byDiscountCode,
        totalCoachShare,
        totalClubShare,
        byType,
        legacyPaymentCount,
        undefinedShareItemCount,
        paymentCount,
        installmentPaymentCount: payments.filter((p) => p.installmentNo).length,
        averagePayment: round(averagePayment, 0),
        paymentMethods,
        revenueTrend,
        byCoach,
        byClass,
        sections,
      },
      payments: paymentRows,
      filters: { coaches, classes },
    });
  } catch (error) {
    console.error("GET /api/reports/payments error:", error);
    return NextResponse.json(
      {
        error: "خطا در دریافت گزارش پرداخت‌ها.",
        details: process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500 }
    );
  }
}
