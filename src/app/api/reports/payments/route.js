import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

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


function fullName(person) {
  if (!person) return "بدون نام";
  return `${person.firstname || ""} ${person.lastname || ""}`.trim() || "بدون نام";
}

function toNumber(value) {
  if (!value) return 0;
  return Number(value);
}

function round(value, digits = 1) {
  return Number(Number(value || 0).toFixed(digits));
}

function monthKey(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function GET(request) {
  // ۱. بررسی دسترسی ادمین (و اگر خواستی RECEPTION)
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) {
    return auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);

    const startParam = searchParams.get("start");
    const endParam = searchParams.get("end");
    const coachIdParam = searchParams.get("coachId");
    const classIdParam = searchParams.get("classId");
    const classType = searchParams.get("classType");
    const paymentMethod = searchParams.get("paymentMethod");

    // اگر تاریخ داده نشده بود، پیش‌فرض کل ماه جاری
    const startDate = startParam
      ? new Date(startParam)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    const endDate = endParam
      ? new Date(endParam)
      : new Date();

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: "فرمت تاریخ ارسال شده نامعتبر است." },
        { status: 400 }
      );
    }

    if (startDate > endDate) {
      return NextResponse.json(
        { error: "تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد." },
        { status: 400 }
      );
    }

    const coachId = coachIdParam ? Number(coachIdParam) : null;
    const classId = classIdParam ? Number(classIdParam) : null;

    // شرط‌های فیلتر
    const where = {
      paidAt: {
        gte: startDate,
        lte: endDate,
      },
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
    const averagePayment = paymentCount ? totalAmount / paymentCount : 0;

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
          paymentCount: 0,
        });
      }
      const row = byCoachMap.get(id);
      row.totalAmount += toNumber(payment.amount);
      row.paymentCount += 1;
    }

    const byCoach = [...byCoachMap.values()]
      .sort((a, b) => b.totalAmount - a.totalAmount)
      .map((row) => ({
        ...row,
        sharePercent: totalAmount ? round((row.totalAmount / totalAmount) * 100, 1) : 0,
      }));

    // تفکیک کلاس
    const byClassMap = new Map();
    for (const payment of payments) {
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

    // سطرهای جدول
    const paymentRows = payments.map((payment) => ({
      id: payment.id,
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
      paidAt: payment.paidAt,
    }));

    return NextResponse.json({
      summary: {
        totalAmount,
        totalCoachShare: 0,
        totalClubShare: totalAmount,
        paymentCount,
        averagePayment: round(averagePayment, 0),
        paymentMethods,
        revenueTrend,
        byCoach,
        byClass,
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
