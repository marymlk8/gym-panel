// ============================================================
// شهریه قسطی (دو قسط)
//
// اصل طراحی:
//  • هر قسط یک پرداخت جداگانه‌ی Tuition است (تاریخ و روش پرداخت خودش را دارد).
//    پس همه‌ی گزارش‌ها، مانده‌ی مربی و تسویه‌ها «فقط پول دریافت‌شده» را می‌بینند.
//  • فقط قسط اول (installmentNo = 1) دوره‌ی شهریه را فعال می‌کند؛ قسط دوم دوره‌ی
//    تازه نمی‌سازد.
//  • قسط پرداخت‌نشده در جدول TuitionInstallmentPlan می‌ماند (مطالبات)، نه در درآمد.
//  • سهم مربی و تخفیف هر قسط، به نسبت مبلغ آن قسط از «شهریه‌ی کلاس» تقسیم می‌شود و
//    قسط آخر باقی‌مانده را می‌گیرد؛ پس جمع قسط‌ها همیشه دقیقاً برابر کل می‌شود.
//  • برنامه‌های اضافه (تمرینی/غذایی) فقط در قسط اول و کامل پرداخت می‌شوند.
//
// این فایل به Prisma وابسته نیست تا جداگانه تست شود.
// ============================================================

export const INSTALLMENT_COUNT = 2;

// بعد از سررسید قسط دوم، این‌قدر روز مهلت است؛ بعد از آن حضور و غیاب بسته می‌شود.
export const INSTALLMENT_GRACE_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * تقسیم شهریه‌ی کلاس بین دو قسط.
 * @param {object} p
 * @param {number} p.classAmount          مبلغ نهایی شهریه‌ی کلاس (بعد از تخفیف)
 * @param {number} p.coachShare           کل سهم مربی از شهریه‌ی کلاس
 * @param {number} p.discountAmount       کل تخفیف
 * @param {number} p.discountCoachAmount  بخش تخفیف به عهده‌ی مربی
 * @param {number} p.firstAmount          مبلغ قسط اول (بخش شهریه‌ی کلاس)
 * @returns {{ ok: true, first: object, second: object } | { ok: false, error: string }}
 */
export function splitClassInstallments({
  classAmount,
  coachShare = 0,
  discountAmount = 0,
  discountCoachAmount = 0,
  firstAmount,
}) {
  const total = Math.round(Number(classAmount));
  const first = Math.round(Number(firstAmount));

  if (!Number.isFinite(total) || total <= 0) {
    return { ok: false, error: "مبلغ شهریه‌ی کلاس معتبر نیست." };
  }
  if (!Number.isFinite(first) || first <= 0 || first >= total) {
    return {
      ok: false,
      error: `مبلغ قسط اول باید بیشتر از صفر و کمتر از مبلغ نهایی شهریه (${total.toLocaleString("fa-IR")} تومان) باشد.`,
    };
  }

  const part = (value) => Math.round((Number(value || 0) * first) / total);

  const firstPart = {
    amount: first,
    coachShare: part(coachShare),
    discountAmount: part(discountAmount),
    discountCoachAmount: part(discountCoachAmount),
  };

  const secondPart = {
    amount: total - first,
    coachShare: Math.round(coachShare || 0) - firstPart.coachShare,
    discountAmount: Math.round(discountAmount || 0) - firstPart.discountAmount,
    discountCoachAmount: Math.round(discountCoachAmount || 0) - firstPart.discountCoachAmount,
  };

  return { ok: true, first: firstPart, second: secondPart };
}

/**
 * وضعیت قسط دوم یک طرح.
 *  PAID      پرداخت شده
 *  CANCELLED طرح لغو شده (پرداخت اول حذف شده)
 *  PENDING   هنوز به سررسید نرسیده
 *  OVERDUE   سررسید گذشته، هنوز در مهلت
 *  BLOCKED   سررسید + مهلت گذشته؛ حضور و غیاب بسته است
 */
export function getInstallmentState(plan, now = new Date()) {
  if (!plan) return "NONE";
  if (plan.status === "COMPLETED") return "PAID";
  if (plan.status === "CANCELLED") return "CANCELLED";

  const due = new Date(plan.dueDate).getTime();
  const nowMs = now.getTime();

  if (nowMs > due + INSTALLMENT_GRACE_DAYS * DAY_MS) return "BLOCKED";
  if (nowMs > due) return "OVERDUE";
  return "PENDING";
}

/**
 * شرط Prisma برای «دوره‌ای که قسط معوقِ از مهلت گذشته ندارد».
 * در همه‌ی کوئری‌هایی که دوره‌ی قابل‌حضور پیدا می‌کنند spread می‌شود.
 */
export function noBlockingInstallmentWhere(now = new Date()) {
  const cutoff = new Date(now.getTime() - INSTALLMENT_GRACE_DAYS * DAY_MS);
  return {
    installmentPlans: {
      none: { status: "ACTIVE", dueDate: { lt: cutoff } },
    },
  };
}
