// src/lib/planPurchases.js
// خرید مستقل برنامه‌ی تمرینی/غذایی (بدون کلاس و بدون دوره‌ی شهریه).
//
// قانون‌ها:
//  • قیمت «فقط» از پروفایل مربی خوانده می‌شود؛ ادمین/منشی مبلغ وارد نمی‌کند.
//  • سهم مربی/باشگاه از قانون «اختصاصی مربی ← سراسری باشگاه» محاسبه می‌شود.
//    اگر قیمت یا قانون سهم تعریف نشده باشد، فروش انجام نمی‌شود (نه اینکه سهم صفر ثبت شود).
//  • هر خرید = یک Tuition (classId = null) + یک TuitionItem. خودِ TuitionItem همان «خرید» است
//    و برنامه‌ی اختصاص‌یافته بعداً با tuitionItemId به آن وصل می‌شود.
//  • سهم و قیمت در لحظه‌ی خرید ذخیره می‌شوند؛ تغییر بعدی قیمت مربی اثری روی خریدهای قبلی ندارد.

import { getClubSetting } from "@/lib/clubSettings";
import {
  ITEM_TYPES,
  ITEM_TYPE_LABELS,
  buildPlanSale,
  normalizeMoney,
  resolveShareRule,
  toNum,
} from "@/lib/tuitionShare";

export const PLAN_TYPES = [ITEM_TYPES.WORKOUT_PLAN, ITEM_TYPES.NUTRITION_PLAN];
export const PAYMENT_METHODS = ["CASH", "ONLINE", "POS"];

const PRICE_FIELD = {
  [ITEM_TYPES.WORKOUT_PLAN]: "workoutPlanPrice",
  [ITEM_TYPES.NUTRITION_PLAN]: "nutritionPlanPrice",
};

const fail = (error, status = 400, code = null) => ({ ok: false, error, status, code });

/**
 * پیش‌فاکتور یک برنامه: قیمت و سهم‌ها، بدون ثبت چیزی.
 * @returns {Promise<{ok:true, ...} | {ok:false, error:string, status:number, code:string|null}>}
 */
export async function quotePlan(db, { coachId, type }) {
  if (!PLAN_TYPES.includes(type)) return fail("نوع برنامه معتبر نیست.");
  if (!Number.isInteger(coachId) || coachId <= 0) return fail("مربی را انتخاب کنید.");

  const coach = await db.coach.findUnique({
    where: { id: coachId },
    select: {
      id: true,
      firstname: true,
      lastname: true,
      planShareType: true,
      planShareValue: true,
      workoutPlanPrice: true,
      nutritionPlanPrice: true,
    },
  });
  if (!coach) return fail("مربی پیدا نشد.", 404);

  const label = ITEM_TYPE_LABELS[type];
  const coachName = `${coach.firstname} ${coach.lastname}`.trim();

  // null = تعریف نشده ؛ ۰ = رایگانِ صریح
  const price = normalizeMoney(toNum(coach[PRICE_FIELD[type]]));
  if (price === null) {
    return fail(
      `قیمت ${label} برای مربی «${coachName}» تعریف نشده است. ابتدا آن را در پروفایل مربی ثبت کنید.`,
      409,
      "PRICE_UNDEFINED"
    );
  }

  const clubSetting = await getClubSetting(db);
  const rule = resolveShareRule({
    coachType: coach.planShareType,
    coachValue: coach.planShareValue,
    clubType: clubSetting.planShareType,
    clubValue: clubSetting.planShareValue,
  });
  if (!rule) {
    return fail(
      "سهم باشگاه از برنامه‌ها تعریف نشده است. ابتدا از «تنظیمات ← سهم باشگاه» آن را مشخص کنید.",
      409,
      "SHARE_UNDEFINED"
    );
  }

  const sale = buildPlanSale({ type, price, planRule: rule });
  const coachPercent = sale.item.sharePercent == null ? null : Number(sale.item.sharePercent);

  return {
    ok: true,
    coach: { id: coach.id, name: coachName },
    type,
    typeLabel: label,
    price: sale.total,
    free: sale.total === 0,
    coachShare: sale.coachShare,
    clubShare: sale.clubShare,
    coachPercent,
    clubPercent: coachPercent == null ? null : Math.round((100 - coachPercent) * 100) / 100,
    ruleSource: rule.source, // "COACH" | "CLUB"
    item: sale.item, // آماده‌ی ذخیره در TuitionItem
  };
}

/** ثبت خرید (داخل تراکنش). quote باید خروجیِ موفق quotePlan باشد. */
export async function createPlanPurchase(tx, { memberId, quote, paymentMethod, note }) {
  const method = PAYMENT_METHODS.includes(paymentMethod) ? paymentMethod : "CASH";
  const cleanNote = typeof note === "string" && note.trim() ? note.trim() : null;

  const tuition = await tx.tuition.create({
    data: {
      memberId,
      coachId: quote.coach.id,
      classId: null,
      amount: quote.price,
      discountAmount: 0,
      discountCoachAmount: 0,
      paymentMethod: method,
      note: cleanNote,
    },
  });
  const item = await tx.tuitionItem.create({ data: { ...quote.item, tuitionId: tuition.id } });
  return { tuition, item };
}

/** include مشترک برای خواندن خریدها */
export const purchaseInclude = {
  tuition: {
    select: {
      id: true,
      paidAt: true,
      paymentMethod: true,
      note: true,
      deletedAt: true,
      memberId: true,
      coachId: true,
      member: { select: { id: true, firstname: true, lastname: true } },
      coach: { select: { id: true, firstname: true, lastname: true } },
      // خریدهای مستقلِ قدیمی با «دوره‌ی بدون کلاس» ساخته شده‌اند؛ برنامه‌شان از همین راه پیدا می‌شود.
      tuitionPeriods: {
        select: {
          workoutPlans: { select: { id: true, title: true } },
          nutritionPlans: { select: { id: true, title: true } },
        },
      },
    },
  },
  workoutPlan: { select: { id: true, title: true } },
  nutritionPlan: { select: { id: true, title: true } },
};

/** تبدیل ردیف TuitionItem (با purchaseInclude) به شکل ساده برای UI */
export function serializePurchase(row) {
  const t = row.tuition;
  const amount = toNum(row.amount) ?? 0;
  const coachShare = toNum(row.coachShareAmount) ?? 0;

  let assigned = null;
  if (row.type === ITEM_TYPES.WORKOUT_PLAN) {
    const own = row.workoutPlan;
    const legacy = t.tuitionPeriods.flatMap((p) => p.workoutPlans)[0];
    const plan = own || legacy;
    if (plan) assigned = { id: plan.id, title: plan.title, kind: "workout" };
  } else if (row.type === ITEM_TYPES.NUTRITION_PLAN) {
    const own = row.nutritionPlan;
    const legacy = t.tuitionPeriods.flatMap((p) => p.nutritionPlans)[0];
    const plan = own || legacy;
    if (plan) assigned = { id: plan.id, title: plan.title, kind: "nutrition" };
  }

  return {
    id: row.id,
    tuitionId: t.id,
    paidAt: t.paidAt,
    paymentMethod: t.paymentMethod,
    note: t.note,
    type: row.type,
    typeLabel: ITEM_TYPE_LABELS[row.type] || "—",
    amount,
    coachShare,
    clubShare: amount - coachShare,
    sharePercent: row.sharePercent == null ? null : Number(row.sharePercent),
    member: t.member,
    coach: t.coach,
    status: assigned ? "ASSIGNED" : "AWAITING_ASSIGNMENT",
    assignedPlan: assigned,
  };
}

/**
 * خریدِ قابل اختصاص را برای مسیر assign بارگذاری و اعتبارسنجی می‌کند.
 * @returns {Promise<{ok:true, item, tuition} | {ok:false, error, status}>}
 */
export async function loadAssignablePurchase(db, { purchaseId, memberId, type }) {
  const item = await db.tuitionItem.findUnique({
    where: { id: purchaseId },
    select: {
      id: true,
      type: true,
      tuition: { select: { id: true, memberId: true, coachId: true, classId: true, deletedAt: true } },
      workoutPlan: { select: { id: true } },
      nutritionPlan: { select: { id: true } },
    },
  });

  if (!item || !PLAN_TYPES.includes(item.type)) return fail("خرید برنامه پیدا نشد.", 404);
  if (item.type !== type) return fail(`این خرید برای ${ITEM_TYPE_LABELS[item.type]} است، نه ${ITEM_TYPE_LABELS[type]}.`, 409);
  if (item.tuition.deletedAt) return fail("این خرید حذف شده است.", 409);
  if (item.tuition.classId != null) return fail("این پرداخت مربوط به کلاس است، نه خرید مستقل برنامه.", 400);
  if (item.tuition.memberId !== memberId) return fail("این خرید متعلق به این شاگرد نیست.", 400);
  if (item.workoutPlan || item.nutritionPlan) return fail("برای این خرید قبلاً برنامه اختصاص داده شده است.", 409);

  return { ok: true, item, tuition: item.tuition };
}
