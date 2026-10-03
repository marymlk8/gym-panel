// src/lib/tuitionShare.js
// محاسبه‌ی ریز اقلام پرداخت و سهم مربی.
//
// قانون‌ها:
//  • شهریه‌ی کلاس و برنامه‌ها «دو مسیر جدا» هستند: tuitionSharePercent و planSharePercent
//    روی مربی. تغییر یکی روی دیگری اثر ندارد.
//  • درصد null یعنی «تعریف نشده» → سهم مربی صفر ثبت می‌شود و sharePercent هم null می‌ماند
//    (در گزارش از «صفر درصد» قابل تشخیص است).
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

/**
 * @param {object} p
 * @param {number} p.grossClassAmount     شهریه‌ی کلاس قبل از تخفیف
 * @param {number} p.finalClassAmount     شهریه‌ی کلاس بعد از تخفیف
 * @param {number} p.coachDiscountAmount  بخشی از تخفیف که از سهم مربی کم می‌شود
 * @param {number|null} p.tuitionSharePercent
 * @param {number|null} p.planSharePercent
 * @param {{type:string, price:number, templateId?:number|null, title?:string|null}[]} p.plans
 *        برنامه‌های انتخاب‌شده با قیمت نهایی (templateId/title: کدام برنامه خریده شده؛ null = سفارشی)
 */
export function buildTuitionItems({
  includeClass = true, // false: خرید مستقل برنامه (بدون شهریه‌ی کلاس)
  grossClassAmount = 0,
  finalClassAmount = 0,
  coachDiscountAmount = 0,
  tuitionSharePercent = null,
  planSharePercent = null,
  plans = [],
}) {
  const items = [];

  const tPct = normalizePercent(tuitionSharePercent);
  const classShare =
    tPct === null
      ? 0
      : Math.min(
          finalClassAmount,
          Math.max(0, Math.round((grossClassAmount * tPct) / 100) - Math.round(coachDiscountAmount || 0))
        );

  if (includeClass) {
    items.push({
      type: ITEM_TYPES.CLASS,
      amount: Math.round(finalClassAmount),
      sharePercent: tPct,
      coachShareAmount: classShare,
    });
  }

  const pPct = normalizePercent(planSharePercent);
  for (const plan of plans) {
    const price = Math.round(plan.price);
    items.push({
      type: plan.type,
      amount: price,
      sharePercent: pPct,
      coachShareAmount: pPct === null ? 0 : Math.round((price * pPct) / 100),
      planTemplateId: plan.templateId ?? null,
      planTitle: plan.title ?? null,
    });
  }

  const total = items.reduce((sum, it) => sum + it.amount, 0);
  const coachShare = items.reduce((sum, it) => sum + it.coachShareAmount, 0);

  return { items, total, coachShare };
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

  const percentFields = [
    ["tuitionSharePercent", "درصد سهم از شهریه"],
    ["planSharePercent", "درصد سهم از برنامه‌ها"],
  ];
  for (const [key, label] of percentFields) {
    if (body[key] === undefined) continue;
    if (isBlank(body[key])) {
      data[key] = null;
      continue;
    }
    const v = normalizePercent(body[key]);
    if (v === null) return { error: `${label} باید عددی بین ۰ تا ۱۰۰ باشد.` };
    data[key] = v;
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
    tuitionSharePercent: toNum(coach.tuitionSharePercent),
    planSharePercent: toNum(coach.planSharePercent),
    workoutPlanPrice: toNum(coach.workoutPlanPrice),
    nutritionPlanPrice: toNum(coach.nutritionPlanPrice),
  };
}
