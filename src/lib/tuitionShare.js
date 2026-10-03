// src/lib/tuitionShare.js
// محاسبه‌ی ریز اقلام پرداخت و سهم مربی.
//
// قانون‌ها:
//  • شهریه‌ی کلاس و برنامه‌ها «دو مسیر جدا» هستند. برای هرکدام «سهم باشگاه» (درصد یا مبلغ ثابت)
//    در تنظیمات سراسری تعریف می‌شود و برای هر مربی می‌شود استثنای اختصاصی گذاشت.
//  • اگر هیچ قانونی تعریف نشده باشد → سهم مربی صفر و sharePercent برابر null می‌ماند
//    (در گزارش از «صفر درصد» قابل تشخیص است).
//  • سهم هر پرداخت در لحظه‌ی ثبت ذخیره می‌شود؛ تغییر بعدی قانون روی پرداخت‌های قبلی اثر ندارد.
//  • سهم مربی از شهریه‌ی کلاس، با احترام به «چه کسی تخفیف را می‌پردازد»:
//      سهم = درصد × مبلغ اصلی − بخشی از تخفیف که به عهده‌ی مربی است
//    (تخفیفِ به عهده‌ی آموزشگاه، سهم مربی را کم نمی‌کند.)
//  • برنامه‌ها تخفیف نمی‌گیرند.
//  • همه‌ی مبلغ‌ها تومانِ صحیح هستند.

export const ITEM_TYPES = {
  CLASS: "CLASS",
  WORKOUT_PLAN: "WORKOUT_PLAN",
  NUTRITION_PLAN: "NUTRITION_PLAN",
};

export const ITEM_TYPE_LABELS = {
  CLASS: "شهریه کلاس",
  WORKOUT_PLAN: "برنامه تمرینی",
  NUTRITION_PLAN: "برنامه غذایی",
};

export function toNum(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** درصد معتبر (۰ تا ۱۰۰) یا null */
export function normalizePercent(v) {
  const n = toNum(v);
  if (n === null) return null;
  if (n < 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

/** تومان صحیح غیرمنفی یا null */
export function normalizeMoney(v) {
  const n = toNum(v);
  if (n === null || n < 0) return null;
  return Math.round(n);
}

export const CLUB_SHARE_TYPES = ["PERCENT", "FIXED"];

/**
 * اعتبارسنجی «سهم باشگاه» (نوع + مقدار). هر دو خالی = تعریف نشده.
 * PERCENT: ۰ تا ۱۰۰ — FIXED: تومان صحیح غیرمنفی.
 * @returns {{ type: string|null, value: number|null } | { error: string }}
 */
export function parseClubShare(type, value, label) {
  const blank = (v) => v === undefined || v === null || v === "";
  if (blank(type) && blank(value)) return { type: null, value: null };
  if (!CLUB_SHARE_TYPES.includes(type)) return { error: `نوع سهم باشگاه از ${label} معتبر نیست.` };
  if (blank(value)) return { error: `مقدار سهم باشگاه از ${label} را وارد کنید.` };
  if (type === "PERCENT") {
    const v = normalizePercent(value);
    if (v === null) return { error: `درصد سهم باشگاه از ${label} باید بین ۰ تا ۱۰۰ باشد.` };
    return { type, value: v };
  }
  const v = normalizeMoney(value);
  if (v === null) return { error: `مبلغ سهم باشگاه از ${label} باید عدد صحیح و غیرمنفی (تومان) باشد.` };
  return { type, value: v };
}

function toRule(type, value) {
  if (type === "PERCENT") {
    const v = normalizePercent(value);
    return v === null ? null : { type, value: v };
  }
  if (type === "FIXED") {
    const v = normalizeMoney(value);
    return v === null ? null : { type, value: v };
  }
  return null;
}

/**
 * قانون سهم باشگاه برای یک مسیر (شهریه‌ی کلاس یا برنامه‌ها):
 *  ۱) اگر برای این مربی قانون اختصاصی تعریف شده باشد، همان
 *  ۲) وگرنه قانون سراسری باشگاه (تنظیمات)
 *  ۳) وگرنه null → تعریف نشده؛ سهم مربی صفر ثبت می‌شود
 * @returns {{ type: "PERCENT"|"FIXED", value: number, source: "COACH"|"CLUB" } | null}
 */
export function resolveShareRule({ coachType = null, coachValue = null, clubType = null, clubValue = null } = {}) {
  const own = toRule(coachType, coachValue);
  if (own) return { ...own, source: "COACH" };
  const general = toRule(clubType, clubValue);
  if (general) return { ...general, source: "CLUB" };
  return null;
}

/**
 * سهم مربی/باشگاه از یک ردیف.
 *   سهم باشگاه از مبلغ اصلی = درصد × مبلغ اصلی  یا  مبلغ ثابت (حداکثر خود مبلغ)
 *   سهم مربی = مبلغ اصلی − سهم باشگاه − بخشی از تخفیف که به عهده‌ی مربی است
 * (تخفیفِ به عهده‌ی آموزشگاه، سهم مربی را کم نمی‌کند.)
 */
export function computeShare({ rule, grossAmount, finalAmount, coachDiscountAmount = 0 }) {
  const gross = Math.round(grossAmount);
  const final = Math.round(finalAmount);

  // قانونی تعریف نشده: درصد null می‌ماند و سهم مربی صفر است.
  if (!rule) return { coachShareAmount: 0, clubShareAmount: final, sharePercent: null };

  let clubCut = rule.type === "PERCENT" ? Math.round((gross * rule.value) / 100) : Math.round(rule.value);
  clubCut = Math.min(Math.max(clubCut, 0), gross);

  const coachEntitlement = gross - clubCut;
  const coachShareAmount = Math.min(final, Math.max(0, coachEntitlement - Math.round(coachDiscountAmount || 0)));

  // درصد سهم مربی از مبلغ اصلی (برای نمایش در گزارش)
  const sharePercent = gross > 0 ? Math.round((coachEntitlement / gross) * 10000) / 100 : 0;

  return { coachShareAmount, clubShareAmount: final - coachShareAmount, sharePercent };
}

/**
 * @param {object} p
 * @param {number} p.grossClassAmount     شهریه‌ی کلاس قبل از تخفیف
 * @param {number} p.finalClassAmount     شهریه‌ی کلاس بعد از تخفیف
 * @param {number} p.coachDiscountAmount  بخشی از تخفیف که از سهم مربی کم می‌شود
 * @param {object|null} p.classRule       خروجی resolveShareRule برای شهریه‌ی کلاس
 * @param {object|null} p.planRule        خروجی resolveShareRule برای برنامه‌ها
 * @param {{type:string, price:number}[]} p.plans  برنامه‌های انتخاب‌شده با قیمت نهایی
 */
export function buildTuitionItems({
  includeClass = true,
  grossClassAmount = 0,
  finalClassAmount,
  coachDiscountAmount = 0,
  classRule = null,
  planRule = null,
  plans = [],
}) {
  // فقط فیلدهای مدل TuitionItem ذخیره می‌شوند؛ سهم باشگاه همیشه «مبلغ − سهم مربی» است.
  const toItem = (type, amount, share) => ({
    type,
    amount,
    sharePercent: share.sharePercent,
    coachShareAmount: share.coachShareAmount,
  });

  const items = [];

  if (includeClass) {
    items.push(
      toItem(
        ITEM_TYPES.CLASS,
        Math.round(finalClassAmount),
        computeShare({
          rule: classRule,
          grossAmount: grossClassAmount,
          finalAmount: finalClassAmount,
          coachDiscountAmount,
        })
      )
    );
  }

  // برنامه‌ها تخفیف نمی‌گیرند.
  for (const plan of plans) {
    const price = Math.round(plan.price);
    items.push(toItem(plan.type, price, computeShare({ rule: planRule, grossAmount: price, finalAmount: price })));
  }

  const total = items.reduce((sum, it) => sum + it.amount, 0);
  const coachShare = items.reduce((sum, it) => sum + it.coachShareAmount, 0);

  return { items, total, coachShare, clubShare: total - coachShare };
}

/**
 * فروش مستقل یک برنامه (بدون کلاس و بدون دوره‌ی شهریه).
 * قیمت صفر مجاز است (برنامه‌ی رایگان/هدیه): سهم مربی و باشگاه هر دو صفر می‌شود.
 * @param {{ type: string, price: number, planRule: object|null }} p
 */
export function buildPlanSale({ type, price, planRule = null }) {
  const amount = Math.round(price);
  const share = computeShare({ rule: planRule, grossAmount: amount, finalAmount: amount });
  const item = {
    type,
    amount,
    sharePercent: share.sharePercent,
    coachShareAmount: share.coachShareAmount,
  };
  return { item, total: amount, coachShare: item.coachShareAmount, clubShare: amount - item.coachShareAmount };
}

/**
 * خواندن فیلدهای مالی مربی از بدنه‌ی درخواست (ساخت/ویرایش).
 * فیلدی که در body نیامده باشد در خروجی هم نمی‌آید (برای PUT: دست‌نخورده می‌ماند).
 * رشته‌ی خالی یا null یعنی «پاک کردن» (مقدار null).
 * @returns {{ data: object } | { error: string }}
 */
export function parseCoachFinance(body = {}) {
  const data = {};
  const isBlank = (v) => v === "" || v === null;

  // سهم باشگاه (استثنای اختصاصی مربی). هر دو خالی = پاک‌کردن (استفاده از تنظیمات سراسری).
  const shareFields = [
    ["classShareType", "classShareValue", "شهریه‌ی کلاس"],
    ["planShareType", "planShareValue", "برنامه‌ها"],
  ];
  for (const [typeKey, valueKey, label] of shareFields) {
    if (body[typeKey] === undefined && body[valueKey] === undefined) continue;
    const r = parseClubShare(body[typeKey], body[valueKey], label);
    if (r.error) return { error: r.error };
    data[typeKey] = r.type;
    data[valueKey] = r.value;
  }

  const priceFields = [
    ["workoutPlanPrice", "قیمت برنامه‌ی تمرینی"],
    ["nutritionPlanPrice", "قیمت برنامه‌ی غذایی"],
  ];
  for (const [key, label] of priceFields) {
    if (body[key] === undefined) continue;
    if (isBlank(body[key])) {
      data[key] = null;
      continue;
    }
    const v = normalizeMoney(body[key]);
    if (v === null) return { error: `${label} باید عددی صحیح و غیرمنفی (تومان) باشد.` };
    data[key] = v;
  }

  return { data };
}

/** تبدیل فیلدهای Decimal مربی به عدد ساده برای JSON */
export function serializeCoachFinance(coach) {
  if (!coach) return coach;
  return {
    ...coach,
    classShareValue: toNum(coach.classShareValue),
    planShareValue: toNum(coach.planShareValue),
    workoutPlanPrice: toNum(coach.workoutPlanPrice),
    nutritionPlanPrice: toNum(coach.nutritionPlanPrice),
  };
}
