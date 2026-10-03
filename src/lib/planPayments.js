const PRICE_FIELD = {
  WORKOUT_PLAN: "workoutPlanPrice",
  NUTRITION_PLAN: "nutritionPlanPrice",
};
// src/lib/planPayments.js
// آیا هزینه‌ی برنامه‌ی تمرینی/غذایی برای یک دوره‌ی شهریه پرداخت شده؟
//
// قانون (هشدار نرم، نه قفل):
//  • پرداخت قدیمی بدون ریز اقلام (قبل از این قابلیت) → هشدار نمی‌دهیم.
//  • اگر مربی برای این نوع برنامه قیمتی تعریف نکرده → برنامه رایگان است، هشدار نمی‌دهیم.
//  • اگر پرداخت ریز اقلام دارد ولی ردیف همین نوع برنامه در آن نیست → «پرداخت‌نشده».
//  • پرداخت حذف‌شده (deletedAt) یا دوره‌ی بدون پرداخت → هشدار نمی‌دهیم
//    (برای آن‌ها قبلاً جای دیگری اعتبار دوره چک می‌شود).

import { ITEM_TYPES, ITEM_TYPE_LABELS, toNum } from "@/lib/tuitionShare";

/**
 * @param {object} db            prisma یا tx
 * @param {object} args
 * @param {number} args.tuitionPeriodId
 * @param {"WORKOUT_PLAN"|"NUTRITION_PLAN"} args.planType
 * @returns {Promise<{ unpaid: boolean, price: number|null, planLabel: string, coachName: string|null, message: string|null }>}
 */
export async function checkPlanPayment(db, { tuitionPeriodId, planType }) {
  const planLabel = ITEM_TYPE_LABELS[planType] || "برنامه";
  const ok = { unpaid: false, price: null, planLabel, coachName: null, message: null };

  const period = await db.tuitionPeriod.findUnique({
    where: { id: tuitionPeriodId },
    select: {
      class: {
        select: {
          coach: {
            select: { firstname: true, lastname: true, workoutPlanPrice: true, nutritionPlanPrice: true },
          },
        },
      },
      tuition: {
        select: {
          deletedAt: true,
          coach: { select: { firstname: true, lastname: true, workoutPlanPrice: true, nutritionPlanPrice: true } },
          items: { select: { type: true, amount: true } },
        },
      },
    },
  });

  const tuition = period?.tuition;
  if (!tuition || tuition.deletedAt) return ok;

  // پرداخت قدیمی (قبل از ریز اقلام)
  if (!tuition.items || tuition.items.length === 0) return ok;

  // مربیِ فروشنده: مربی کلاس، وگرنه مربیِ ثبت‌شده روی پرداخت (خرید مستقل)
  const coach = period.class?.coach || tuition.coach || null;

  // وجود TuitionItem همین نوع، منبع حقیقتِ پرداخت تاریخی است؛ قیمت فعلی مربی
  // نباید پرداخت قبلی را دوباره محاسبه یا باطل کند.
  if (tuition.items.some((item) => item.type === planType)) return ok;

  const priceField = PRICE_FIELD[planType];
  const price = toNum(coach?.[priceField]);
  if (!price || price <= 0) return ok;

  const coachName = coach ? `${coach.firstname} ${coach.lastname}`.trim() : null;

  return {
    unpaid: true,
    price,
    planLabel,
    coachName,
    message: `هزینه‌ی ${planLabel}${coachName ? ` (قیمت مربی «${coachName}»)` : ""} برای این دوره ثبت نشده است. در صورت ادامه، برنامه بدون دریافت هزینه اختصاص داده می‌شود.`,
  };
}
