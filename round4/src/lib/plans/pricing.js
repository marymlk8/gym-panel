// src/lib/plans/pricing.js
// قیمت برنامه‌ی تمرینی/غذایی — یک منبع حقیقت برای سرور و فرم‌ها.
//
// ترتیب تعیین قیمت هنگام فروش:
//   ۱) مبلغی که منشی/ادمین دستی وارد کرده (۰ = رایگان/هدیه)
//   ۲) قیمت خودِ برنامه (قالب): «رایگان» ← ۰، یا مبلغ ثبت‌شده
//   ۳) قیمت پیش‌فرض مربی (فقط وقتی برنامه قیمت ندارد، مثلاً برنامه‌ی سفارشی)
//   ۴) هیچ‌کدام → null (برنامه هنوز قیمت‌گذاری نشده و فروش مجاز نیست)

import { toNum } from "@/lib/tuitionShare";

/**
 * قیمت مؤثر یک برنامه.
 * @param {{ template?: { isFree?: boolean, price?: any } | null, coachDefault?: any }} args
 * @returns {number|null}  null یعنی قیمتی تعریف نشده
 */
export function resolvePlanPrice({ template = null, coachDefault = null } = {}) {
  if (template?.isFree) return 0;

  const own = toNum(template?.price);
  if (own !== null && own >= 0) return Math.round(own);

  const fallback = toNum(coachDefault);
  if (fallback !== null && fallback >= 0) return Math.round(fallback);

  return null;
}

/**
 * قیمت قالب را از بدنه‌ی درخواست (ساخت/ویرایش قالب) می‌خواند.
 *  - isFree=true  ← { isFree: true, price: null }
 *  - قیمت خالی    ← { isFree: false, price: null }  (قابل فروش نیست تا قیمت‌گذاری شود)
 *  - قیمت معتبر   ← عدد صحیح غیرمنفی (تومان)
 * فیلدی که اصلاً در body نیامده باشد null برمی‌گرداند تا ویرایش (PATCH) آن را دست نزند.
 * @returns {{ data: { isFree: boolean, price: number|null } } | { error: string } | null}
 */
export function parsePlanPriceInput(body) {
  if (!body || (body.isFree === undefined && body.price === undefined)) return null;

  if (body.isFree) return { data: { isFree: true, price: null } };

  const raw = body.price;
  const blank = raw === null || raw === undefined || String(raw).trim() === "";
  if (blank) return { data: { isFree: false, price: null } };

  const n = Number(String(raw).replace(/[,٬\s]/g, ""));
  if (!Number.isSafeInteger(n) || n < 0) {
    return { error: "قیمت برنامه باید یک مبلغ صحیح و نامنفی باشد." };
  }
  return { data: { isFree: false, price: n } };
}
