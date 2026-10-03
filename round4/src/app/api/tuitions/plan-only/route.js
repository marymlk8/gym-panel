import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { coachCanUsePlan } from "@/lib/plans/visibility";
import { resolvePlanPrice } from "@/lib/plans/pricing";
import {
  ITEM_TYPES,
  ITEM_TYPE_LABELS,
  buildTuitionItems,
  normalizeMoney,
  resolveShareRule,
} from "@/lib/tuitionShare";
import { getClubSetting } from "@/lib/clubSettings";

// ==========================================================
// POST /api/tuitions/plan-only
//
// خرید مستقل برنامه‌ی تمرینی/غذایی، بدون ثبت‌نام در کلاس.
//
// ساختار ثبت:
//   Tuition        classId = null، coachId = مربیِ انتخاب‌شده، amount = جمع برنامه‌ها
//   TuitionItem    فقط ردیف‌های WORKOUT_PLAN / NUTRITION_PLAN (با snapshot سهم مربی)
//   TuitionPeriod  classId = null، totalSessions = 0، از امروز تا «مدت اعتبار»
//
// دوره‌ی بدون کلاس فقط برای اختصاص برنامه به کار می‌رود؛ حضور و غیاب، هشدار سررسید
// و شمارش کلاس‌ها بر پایه‌ی کلاس هستند و آن را نمی‌بینند.
//
// body: { memberId, coachId, plans: [{ type, templateId | "custom", price? }], validityDays?, paymentMethod?, note? }
//   price: خالی ← قیمت خودِ برنامه، وگرنه قیمت پیش‌فرض مربی؛ ۰ ← رایگان (هدیه): سهم مربی و باشگاه صفر می‌شود.
//   templateId: شناسه‌ی قالب برنامه‌ای که خریده می‌شود (الزامی)؛ یا "custom" برای برنامه‌ی سفارشی
//   که بعداً ساخته می‌شود. عنوان قالب در لحظه‌ی خرید روی ردیف ذخیره می‌شود.
// ==========================================================

const PLAN_TYPES = [ITEM_TYPES.WORKOUT_PLAN, ITEM_TYPES.NUTRITION_PLAN];
const PAYMENT_METHODS = ["CASH", "ONLINE", "POS"];
const DEFAULT_VALIDITY_DAYS = 30;
const MAX_VALIDITY_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;

const CUSTOM_TITLE = "برنامه سفارشی";

const PRICE_FIELD = {
  [ITEM_TYPES.WORKOUT_PLAN]: "workoutPlanPrice",
  [ITEM_TYPES.NUTRITION_PLAN]: "nutritionPlanPrice",
};

function fail(error, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return fail("اطلاعات ارسال‌شده معتبر نیست.");

    const memberId = Number(body.memberId);
    const coachId = Number(body.coachId);

    if (!Number.isInteger(memberId) || memberId <= 0) return fail("شاگرد انتخاب‌شده معتبر نیست.");
    if (!Number.isInteger(coachId) || coachId <= 0) return fail("مربی را انتخاب کنید.");

    const paymentMethod = PAYMENT_METHODS.includes(body.paymentMethod) ? body.paymentMethod : "CASH";
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;

    // مدت اعتبار (روز)
    let validityDays = DEFAULT_VALIDITY_DAYS;
    if (body.validityDays !== undefined && body.validityDays !== null && body.validityDays !== "") {
      validityDays = Number(body.validityDays);
      if (!Number.isInteger(validityDays) || validityDays < 1 || validityDays > MAX_VALIDITY_DAYS) {
        return fail(`مدت اعتبار باید عددی صحیح بین ۱ تا ${MAX_VALIDITY_DAYS} روز باشد.`);
      }
    }

    const [member, coach] = await Promise.all([
      prisma.member.findUnique({ where: { id: memberId }, select: { id: true } }),
      prisma.coach.findUnique({
        where: { id: coachId },
        select: {
          id: true,
          planShareType: true,
          planShareValue: true,
          workoutPlanPrice: true,
          nutritionPlanPrice: true,
        },
      }),
    ]);

    if (!member) return fail("شاگرد پیدا نشد.", 404);
    if (!coach) return fail("مربی پیدا نشد.", 404);

    // ------------------------------------------------------
    // برنامه‌های انتخاب‌شده؛ قیمت پیش‌فرض از مربی، با امکان قیمت دستی
    // ------------------------------------------------------
    const plans = [];
    const seen = new Set();

    for (const raw of Array.isArray(body.plans) ? body.plans : []) {
      const type = raw?.type;
      if (!PLAN_TYPES.includes(type)) return fail("نوع برنامه‌ی انتخاب‌شده معتبر نیست.");
      if (seen.has(type)) continue;
      seen.add(type);

      const label = ITEM_TYPE_LABELS[type];

      // کدام برنامه؟ قالب مشخص یا «سفارشی»
      let template = null;
      let templateId = null;
      let title = CUSTOM_TITLE;

      if (raw.templateId !== "custom") {
        const id = Number(raw.templateId);
        if (!Number.isInteger(id) || id <= 0) {
          return fail(`مشخص کنید کدام ${label} خریداری می‌شود.`);
        }

        const templateSelect = {
          id: true,
          title: true,
          isActive: true,
          coachId: true,
          visibility: true,
          isFree: true,
          price: true,
        };

        template =
          type === ITEM_TYPES.WORKOUT_PLAN
            ? await prisma.workoutPlanTemplate.findUnique({ where: { id }, select: templateSelect })
            : await prisma.nutritionPlanTemplate.findUnique({ where: { id }, select: templateSelect });

        if (!template) return fail(`${label} انتخاب‌شده پیدا نشد.`, 404);
        if (!template.isActive) return fail(`${label} «${template.title}» غیرفعال است.`, 409);
        if (!coachCanUsePlan(template, coachId)) {
          return fail(`${label} «${template.title}» برای این مربی در دسترس نیست.`, 403);
        }

        templateId = template.id;
        title = template.title;
      }

      // قیمت: ۱) مبلغ دستی (۰ = رایگان/هدیه)  ۲) قیمت خودِ برنامه  ۳) قیمت پیش‌فرض مربی
      const hasOverride = raw.price !== undefined && raw.price !== null && raw.price !== "";
      let price;

      if (hasOverride) {
        price = normalizeMoney(raw.price);
        if (price === null) {
          return fail(`قیمت ${label} باید عدد صحیح و غیرمنفی (تومان) باشد؛ برای رایگان ۰ وارد کنید.`);
        }
      } else {
        price = resolvePlanPrice({ template, coachDefault: coach[PRICE_FIELD[type]] });
        if (price === null) {
          return fail(
            `قیمت ${label} تعریف نشده است؛ قیمت را وارد کنید (۰ برای رایگان) یا قیمت برنامه / پروفایل مربی را ثبت کنید.`
          );
        }
      }

      plans.push({ type, price, templateId, title });
    }

    if (plans.length === 0) return fail("حداقل یک برنامه (تمرینی یا غذایی) را انتخاب کنید.");

    const now = new Date();

    // ------------------------------------------------------
    // جلوگیری از خرید تکراری (دوبار کلیک / ثبت دوباره):
    // همان نوع برنامه از همین مربی که هنوز اعتبار دارد.
    // ------------------------------------------------------
    const duplicate = await prisma.tuitionItem.findFirst({
      where: {
        type: { in: plans.map((p) => p.type) },
        tuition: {
          memberId,
          coachId,
          classId: null,
          deletedAt: null,
          tuitionPeriods: { some: { isActive: true, endDate: { gte: now } } },
        },
      },
      select: { type: true },
    });

    if (duplicate) {
      return fail(
        `برای این شاگرد ${ITEM_TYPE_LABELS[duplicate.type]} از همین مربی ثبت شده و هنوز اعتبار دارد.`,
        409
      );
    }

    const clubSetting = await getClubSetting(prisma);

    const breakdown = buildTuitionItems({
      includeClass: false,
      planRule: resolveShareRule({
        coachType: coach.planShareType,
        coachValue: coach.planShareValue,
        clubType: clubSetting.planShareType,
        clubValue: clubSetting.planShareValue,
      }),
      plans,
    });

    const endDate = new Date(now.getTime() + validityDays * DAY_MS);

    const result = await prisma.$transaction(async (tx) => {
      const tuition = await tx.tuition.create({
        data: {
          memberId,
          coachId,
          classId: null,
          amount: breakdown.total,
          discountAmount: 0,
          discountCoachAmount: 0,
          paymentMethod,
          paidAt: now,
          note,
        },
      });

      await tx.tuitionItem.createMany({
        data: breakdown.items.map((item) => ({ ...item, tuitionId: tuition.id })),
      });

      const tuitionPeriod = await tx.tuitionPeriod.create({
        data: {
          memberId,
          tuitionId: tuition.id,
          classId: null,
          startDate: now,
          endDate,
          totalSessions: 0,
          usedSessions: 0,
          isActive: true,
        },
      });

      return { tuition, tuitionPeriod };
    });

    return NextResponse.json(
      {
        message: "خرید برنامه ثبت شد.",
        tuitionId: result.tuition.id,
        tuitionPeriodId: result.tuitionPeriod.id,
        total: breakdown.total,
        free: breakdown.total === 0,
        coachShare: breakdown.coachShare,
        // برای دکمه‌ی «اختصاص برنامه» بعد از خرید
        plans: plans.map((p) => ({ type: p.type, templateId: p.templateId, title: p.title })),
        validUntil: result.tuitionPeriod.endDate,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/tuitions/plan-only error:", error);
    return fail("خطا در ثبت خرید برنامه.", 500);
  }
}
