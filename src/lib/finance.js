// src/lib/finance.js
// ابزارهای مشترک مالی: تسویه‌ی مربیان (CoachPayout)، هزینه‌ها (Expense) و گزارش مالی.
//
// قانون‌ها:
//  • همه‌ی مبلغ‌ها تومانِ صحیح هستند (Decimal(12,0) در دیتابیس).
//  • مانده‌ی مربی ذخیره نمی‌شود؛ هر بار محاسبه می‌شود:
//      مانده = جمع TuitionItem.coachShareAmount (شهریه‌های حذف‌نشده) − جمع CoachPayout.amount (حذف‌نشده)
//    مانده‌ی مثبت = باشگاه به مربی بدهکار است. منفی = بیش از حق مربی پرداخت شده.
//  • حذف پرداخت/هزینه «نرم» است (deletedAt)، و همه‌ی کوئری‌ها deletedAt = null را می‌شمارند.

import moment from "moment-jalaali";
import { toEnglishDigits } from "@/lib/formatters";

export const MAX_MONEY = 999_999_999_999; // سقف Decimal(12,0)

export const OUTFLOW_METHODS = ["CASH", "BANK_TRANSFER", "CARD_TO_CARD", "POS", "CHEQUE"];
export const OUTFLOW_METHOD_LABELS = {
  CASH: "نقدی",
  BANK_TRANSFER: "واریز بانکی (پایا/ساتنا)",
  CARD_TO_CARD: "کارت به کارت",
  POS: "کارتخوان",
  CHEQUE: "چک",
};

export const EXPENSE_CATEGORIES = [
  "RENT",
  "UTILITIES",
  "MAINTENANCE",
  "EQUIPMENT",
  "SALARY",
  "SUPPLIES",
  "MARKETING",
  "TAX_AND_LEGAL",
  "OTHER",
];
export const EXPENSE_CATEGORY_LABELS = {
  RENT: "اجاره و شارژ ساختمان",
  UTILITIES: "قبوض (آب، برق، گاز، تلفن، اینترنت)",
  MAINTENANCE: "تعمیرات و نگهداری",
  EQUIPMENT: "خرید دستگاه و تجهیزات",
  SALARY: "حقوق پرسنل (غیر از مربیان)",
  SUPPLIES: "اقلام مصرفی و بهداشتی",
  MARKETING: "تبلیغات و بازاریابی",
  TAX_AND_LEGAL: "بیمه، مالیات و عوارض",
  OTHER: "سایر",
};

export const PLAN_ITEM_TYPES = ["WORKOUT_PLAN", "NUTRITION_PLAN"];

// ---------- تبدیل و اعتبارسنجی ----------

export function toNumber(value) {
  if (value === null || value === undefined) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function fullName(person) {
  if (!person) return "بدون نام";
  return `${person.firstname || ""} ${person.lastname || ""}`.trim() || "بدون نام";
}

/** تومان صحیح مثبت (ارقام فارسی و جداکننده‌ی هزارگان مجاز) یا null */
export function parseMoney(value) {
  if (value === null || value === undefined || value === "") return null;
  const cleaned = toEnglishDigits(value).replace(/[,،٬\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isSafeInteger(n) || n <= 0 || n > MAX_MONEY) return null;
  return n;
}

/**
 * تاریخ از ورودی (ISO یا YYYY-MM-DD) یا null.
 * رشته‌ی فقط‌تاریخ به وقت محلی سرور تفسیر می‌شود؛ با endOfDay تا پایان همان روز.
 */
export function parseDateInput(value, { endOfDay = false } = {}) {
  if (value === undefined || value === null || value === "") return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const text = toEnglishDigits(value).trim();
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  let date;
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    date = endOfDay ? new Date(y, mo - 1, d, 23, 59, 59, 999) : new Date(y, mo - 1, d);
    if (date.getMonth() !== mo - 1 || date.getDate() !== d) return null; // مثل 2026-02-31
  } else {
    date = new Date(text);
  }
  return Number.isNaN(date.getTime()) ? null : date;
}

/** تاریخ پرداخت/هزینه نباید بیش از یک روز در آینده باشد */
export function isFutureDate(date) {
  return date.getTime() > Date.now() + 24 * 60 * 60 * 1000;
}

/** بازه‌ی start/end از query string. با defaultToMonth پیش‌فرض = ابتدای ماه جاری تا الان */
export function parseRange(searchParams, { defaultToMonth = false } = {}) {
  const startRaw = searchParams.get("start");
  const endRaw = searchParams.get("end");
  let start = parseDateInput(startRaw);
  let end = parseDateInput(endRaw, { endOfDay: true });

  if (startRaw && !start) return { error: "تاریخ شروع نامعتبر است." };
  if (endRaw && !end) return { error: "تاریخ پایان نامعتبر است." };

  if (defaultToMonth) {
    const now = new Date();
    if (!start) start = new Date(now.getFullYear(), now.getMonth(), 1);
    if (!end) end = now;
  }

  if (start && end && start > end) {
    return { error: "تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد." };
  }
  return { start, end };
}

/** شرط prisma برای یک فیلد تاریخ؛ اگر بازه نبود {} */
export function dateWhere(field, start, end) {
  if (!start && !end) return {};
  return {
    [field]: {
      ...(start ? { gte: start } : {}),
      ...(end ? { lte: end } : {}),
    },
  };
}

export function parsePagination(searchParams) {
  const page = Math.max(1, Number.parseInt(searchParams.get("page") || "1", 10) || 1);
  const rawSize = Number.parseInt(searchParams.get("pageSize") || "50", 10) || 50;
  const pageSize = Math.min(200, Math.max(1, rawSize));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

export function positiveIntOrNull(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** متن اختیاری: خالی → null؛ بلندتر از max → { error } */
export function optionalText(value, max, label) {
  if (value === undefined || value === null) return { value: null };
  const s = String(value).trim();
  if (!s) return { value: null };
  if (s.length > max) return { error: `${label} نباید بیشتر از ${max} کاراکتر باشد.` };
  return { value: s };
}

/** فقط مسیر تصویرهایی که از /api/upload آمده‌اند (مثلاً /api/images/receipts/xxx.jpg) */
export function parseReceiptUrl(value) {
  if (value === undefined || value === null || value === "") return { value: null };
  const s = String(value).trim();
  if (s.length > 300 || s.includes("..") || !s.startsWith("/api/images/")) {
    return { error: "آدرس تصویر فاکتور معتبر نیست؛ ابتدا تصویر را آپلود کنید." };
  }
  return { value: s };
}

// ---------- خروجی JSON ----------

const userSelect = { select: { id: true, username: true } };
export const PAYOUT_INCLUDE = {
  coach: { select: { id: true, firstname: true, lastname: true } },
  createdBy: userSelect,
};
export const EXPENSE_INCLUDE = { createdBy: userSelect };

export function serializePayout(p) {
  return {
    ...p,
    amount: toNumber(p.amount),
    paymentMethodLabel: OUTFLOW_METHOD_LABELS[p.paymentMethod] || "—",
    coachName: p.coach ? fullName(p.coach) : undefined,
  };
}

export function serializeExpense(e) {
  return {
    ...e,
    amount: toNumber(e.amount),
    paymentMethodLabel: OUTFLOW_METHOD_LABELS[e.paymentMethod] || "—",
    categoryLabel: EXPENSE_CATEGORY_LABELS[e.category] || "—",
  };
}

// ---------- منطق درآمد (هماهنگ با reports/payments) ----------

/** فروش مستقل برنامه: بدون کلاس و همه‌ی ریز اقلام از نوع برنامه */
export function isPlanSale(p) {
  return (
    p.classId == null &&
    Array.isArray(p.items) &&
    p.items.length > 0 &&
    p.items.every((it) => PLAN_ITEM_TYPES.includes(it.type))
  );
}

export function paymentCoachShare(p) {
  return (p.items || []).reduce((sum, it) => sum + toNumber(it.coachShareAmount), 0);
}

/** کلید ماه شمسی، مثل "1405-07" (برای روند ماهانه‌ی گزارش مالی) */
export function monthKey(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return moment(d).format("jYYYY-jMM");
}

// ---------- مانده‌ی مربیان ----------

/**
 * مانده‌ی حساب مربیان.
 *  earned/paid/balance همیشه «از ابتدا تا امروز» هستند (مانده تجمعی است).
 *  earnedInPeriod/paidInPeriod فقط در بازه‌ی start..end (اگر بازه نبود، برابر کل).
 *
 * status: OWED (باشگاه بدهکار) | SETTLED (تسویه) | OVERPAID (بیش‌پرداخت)
 */
export async function getCoachBalances(prisma, { coachId = null, start = null, end = null } = {}) {
  const hasPeriod = Boolean(start || end);
  const coachFilter = coachId ? { coachId } : {};

  const inPeriod = (date) => {
    if (!hasPeriod) return true;
    const t = new Date(date).getTime();
    if (start && t < start.getTime()) return false;
    if (end && t > end.getTime()) return false;
    return true;
  };

  const [coaches, tuitions, payoutTotals, payoutPeriodTotals] = await Promise.all([
    prisma.coach.findMany({
      where: coachId ? { id: coachId } : {},
      select: { id: true, firstname: true, lastname: true },
      orderBy: [{ lastname: "asc" }, { firstname: "asc" }],
    }),
    prisma.tuition.findMany({
      where: { deletedAt: null, ...coachFilter },
      select: {
        coachId: true,
        paidAt: true,
        items: { select: { coachShareAmount: true } },
      },
    }),
    prisma.coachPayout.groupBy({
      by: ["coachId"],
      where: { deletedAt: null, ...coachFilter },
      _sum: { amount: true },
      _count: { _all: true },
      _max: { paidAt: true },
    }),
    hasPeriod
      ? prisma.coachPayout.groupBy({
          by: ["coachId"],
          where: { deletedAt: null, ...coachFilter, ...dateWhere("paidAt", start, end) },
          _sum: { amount: true },
        })
      : Promise.resolve([]),
  ]);

  const earnedMap = new Map();
  const earnedPeriodMap = new Map();
  for (const t of tuitions) {
    const share = paymentCoachShare(t);
    if (!share) continue;
    earnedMap.set(t.coachId, (earnedMap.get(t.coachId) || 0) + share);
    if (inPeriod(t.paidAt)) {
      earnedPeriodMap.set(t.coachId, (earnedPeriodMap.get(t.coachId) || 0) + share);
    }
  }

  const paidMap = new Map(payoutTotals.map((r) => [r.coachId, r]));
  const paidPeriodMap = new Map(payoutPeriodTotals.map((r) => [r.coachId, toNumber(r._sum.amount)]));

  return coaches.map((coach) => {
    const earned = earnedMap.get(coach.id) || 0;
    const payoutRow = paidMap.get(coach.id);
    const paid = toNumber(payoutRow?._sum?.amount);
    const balance = earned - paid;

    return {
      coachId: coach.id,
      coachName: fullName(coach),
      earned,
      paid,
      balance,
      status: balance > 0 ? "OWED" : balance < 0 ? "OVERPAID" : "SETTLED",
      earnedInPeriod: hasPeriod ? earnedPeriodMap.get(coach.id) || 0 : earned,
      paidInPeriod: hasPeriod ? paidPeriodMap.get(coach.id) || 0 : paid,
      payoutCount: payoutRow?._count?._all || 0,
      lastPayoutAt: payoutRow?._max?.paidAt || null,
    };
  });
}

export function sumBalances(rows) {
  return rows.reduce(
    (acc, r) => {
      acc.earned += r.earned;
      acc.paid += r.paid;
      acc.balance += r.balance;
      if (r.balance > 0) acc.owed += r.balance;
      if (r.balance < 0) acc.overpaid += -r.balance;
      return acc;
    },
    { earned: 0, paid: 0, balance: 0, owed: 0, overpaid: 0 }
  );
}
