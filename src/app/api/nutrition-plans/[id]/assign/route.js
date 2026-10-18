import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { coachOwnsPeriod, coachPeriodScope } from "@/lib/auth/coachGuard";
import { checkPlanPayment } from "@/lib/planPayments";
import { loadAssignablePurchase } from "@/lib/planPurchases";
import { coachCanUsePlan } from "@/lib/plans/visibility";
import { calculatePlanTotals } from "@/lib/nutrition/calculator";
import { FOOD_SELECT } from "@/lib/nutrition/memberNutritionPlan";

const ROLES = ["ADMIN", "RECEPTION", "COACH"];
const MEALS = ["BREAKFAST", "SNACK_1", "LUNCH", "SNACK_2", "DINNER", "SUPPLEMENTS"];

function errorResponse(error, status = 400) {
  return NextResponse.json({ error }, { status });
}

async function planIdFrom(params) {
  const resolved = await params;
  const id = Number(resolved.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function coachForAuth(auth) {
  if (auth.session?.user?.role !== "COACH") return null;
  return prisma.coach.findFirst({ where: { user: { username: auth.session.user.username } }, select: { id: true } });
}

export async function GET(_request, { params }) {
  const auth = await requireAuth(ROLES);
  if (auth.response) return auth.response;

  try {
    const id = await planIdFrom(params);
    if (!id) return errorResponse("شناسه برنامه معتبر نیست.");

    const template = await prisma.nutritionPlanTemplate.findUnique({
      where: { id },
      select: {
        id: true, title: true, description: true, duration: true, isActive: true, coachId: true, visibility: true,
        targetCalories: true, targetProtein: true, targetCarbs: true, targetFat: true,
        coach: { select: { id: true, firstname: true, lastname: true } },
        days: { orderBy: { dayNumber: "asc" }, select: { id: true, dayNumber: true, _count: { select: { meals: true } } } },
      },
    });
    if (!template) return errorResponse("برنامه غذایی پیدا نشد.", 404);

    const ownCoach = await coachForAuth(auth);
    if (ownCoach && !coachCanUsePlan(template, ownCoach.id)) return errorResponse("این برنامه برای شما در دسترس نیست.", 403);

    // مربی فقط شاگردهای کلاس‌های خودش را می‌بیند (و بدون کدملی)؛
    // قبلاً کل شاگردهای باشگاه با کدملی برای هر مربی برگردانده می‌شد.
    // مربی → شاگردهای خودش؛ ادمین/منشی + برنامه‌ی خصوصی → فقط شاگردهای مربیِ سازنده؛ برنامه‌ی عمومی → همه.
    const memberCoachId = ownCoach?.id ?? (template.visibility === "PRIVATE" ? template.coachId : null);

    const members = await prisma.member.findMany({
      // شاگرد کلاس‌های مربی، یا کسی که از او برنامه‌ی مستقل (بدون کلاس) خریده و هنوز اعتبار دارد
      where: memberCoachId
        ? {
            OR: [
              { enrollments: { some: { isActive: true, class: { coachId: memberCoachId } } } },
              {
                tuitionPeriods: {
                  some: {
                    isActive: true,
                    endDate: { gte: new Date() },
                    ...coachPeriodScope(memberCoachId),
                    classId: null,
                  },
                },
              },
            ],
          }
        : undefined,
      orderBy: [{ firstname: "asc" }, { lastname: "asc" }],
      select: {
        id: true, firstname: true, lastname: true, nationalCode: !ownCoach,
        tuitionPeriods: {
          where: {
            isActive: true, startDate: { lte: new Date() }, endDate: { gte: new Date() },
            ...(memberCoachId ? coachPeriodScope(memberCoachId) : {}),
          },
          orderBy: { startDate: "desc" },
          select: {
            id: true, memberId: true, classId: true, startDate: true, endDate: true, totalSessions: true, usedSessions: true, isActive: true,
            class: { select: { id: true, title: true, type: true } },
          },
        },
      },
    });

    // میانگین روزانه‌ی واقعی قالب (از روی مواد غذایی) برای مقایسه با نیاز شاگرد در صفحه‌ی اختصاص
    const withItems = await prisma.nutritionPlanTemplate.findUnique({
      where: { id },
      select: {
        days: {
          select: {
            dayNumber: true,
            meals: { select: { items: { select: { quantity: true, unit: true, food: { select: FOOD_SELECT } } } } },
          },
        },
      },
    });
    const dailyAverage = withItems ? calculatePlanTotals(withItems).dailyAverage : null;

    return NextResponse.json({ template, members, dailyAverage });
  } catch (error) {
    console.error("GET /api/nutrition-plans/[id]/assign", error);
    return errorResponse("خطا در دریافت اطلاعات اختصاص برنامه.", 500);
  }
}

export async function POST(request, { params }) {
  const auth = await requireAuth(ROLES);
  if (auth.response) return auth.response;

  try {
    const templateId = await planIdFrom(params);
    if (!templateId) return errorResponse("شناسه برنامه معتبر نیست.");

    const body = await request.json();
    const memberId = Number(body.memberId);

    // منبع اختصاص: «خرید مستقل برنامه» (purchaseId) یا «دوره‌ی شهریه‌ی کلاس» (tuitionPeriodId)
    const hasPurchase = body.purchaseId !== undefined && body.purchaseId !== null && body.purchaseId !== "";
    const purchaseId = hasPurchase ? Number(body.purchaseId) : null;
    const tuitionPeriodId = hasPurchase ? null : Number(body.tuitionPeriodId);
    if (!Number.isInteger(memberId) || memberId <= 0) return errorResponse("شاگرد انتخاب‌شده معتبر نیست.");
    if (hasPurchase && (!Number.isInteger(purchaseId) || purchaseId <= 0)) return errorResponse("خرید برنامه انتخاب‌شده معتبر نیست.");
    if (!hasPurchase && (!Number.isInteger(tuitionPeriodId) || tuitionPeriodId <= 0)) return errorResponse("دوره شهریه انتخاب‌شده معتبر نیست.");

    const optionalTarget = (value, min, max) => {
      if (value === undefined || value === null || value === "") return undefined;
      const n = Math.round(Number(value));
      return Number.isFinite(n) && n >= min && n <= max ? n : null;
    };
    const requestedTargets = {
      targetCalories: optionalTarget(body.targetCalories, 800, 6000),
      targetProtein: optionalTarget(body.targetProtein, 0, 500),
      targetCarbs: optionalTarget(body.targetCarbs, 0, 1000),
      targetFat: optionalTarget(body.targetFat, 0, 400),
    };
    if (requestedTargets.targetCalories === null) return errorResponse("کالری هدف باید بین ۸۰۰ تا ۶۰۰۰ باشد.");
    if (requestedTargets.targetProtein === null) return errorResponse("پروتئین هدف نامعتبر است.");
    if (requestedTargets.targetCarbs === null) return errorResponse("کربوهیدرات هدف نامعتبر است.");
    if (requestedTargets.targetFat === null) return errorResponse("چربی هدف نامعتبر است.");

    const [template, member, period] = await Promise.all([
      prisma.nutritionPlanTemplate.findUnique({
        where: { id: templateId },
        include: { days: { orderBy: { dayNumber: "asc" }, include: { meals: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" }, include: { food: { select: { id: true, name: true } } } } } } } } },
      }),
      prisma.member.findUnique({ where: { id: memberId }, select: { id: true, firstname: true, lastname: true } }),
      hasPurchase ? Promise.resolve(null) : prisma.tuitionPeriod.findUnique({ where: { id: tuitionPeriodId }, select: { id: true, memberId: true, classId: true, startDate: true, endDate: true, isActive: true } }),
    ]);

    if (!template) return errorResponse("برنامه غذایی پیدا نشد.", 404);
    if (!template.isActive) return errorResponse("این برنامه غیرفعال است.", 409);
    if (!member) return errorResponse("شاگرد پیدا نشد.", 404);
    if (!hasPurchase && !period) return errorResponse("دوره شهریه پیدا نشد.", 404);
    if (period && period.memberId !== memberId) return errorResponse("دوره شهریه متعلق به این شاگرد نیست.", 400);

    const ownCoach = await coachForAuth(auth);

    // خرید مستقل: برنامه باید بابت همین خرید (مربیِ فروشنده) اختصاص یابد؛ دوره‌ی شهریه نقشی ندارد.
    let purchase = null;
    if (hasPurchase) {
      const loaded = await loadAssignablePurchase(prisma, { purchaseId, memberId, type: "NUTRITION_PLAN" });
      if (!loaded.ok) return errorResponse(loaded.error, loaded.status);
      purchase = loaded;

      const sellerCoachId = loaded.tuition.coachId;
      if (ownCoach && sellerCoachId !== ownCoach.id) return errorResponse("این خرید متعلق به شاگردان شما نیست.", 403);
      if (!coachCanUsePlan(template, sellerCoachId)) return errorResponse("این برنامه برای مربیِ این خرید در دسترس نیست.", 403);
    }

    if (!purchase && ownCoach && !coachCanUsePlan(template, ownCoach.id)) return errorResponse("این برنامه برای شما در دسترس نیست.", 403);
    // مربی فقط به شاگردِ کلاس خودش برنامه بدهد (قبلاً هر memberId/periodId پذیرفته می‌شد).
    if (!purchase && ownCoach && !(await coachOwnsPeriod(ownCoach.id, period.id))) return errorResponse("این شاگرد در کلاس‌های شما نیست.", 403);
    // ادمین/منشی: برنامه‌ی خصوصی فقط به شاگرد مربیِ سازنده‌اش اختصاص می‌یابد.
    if (!purchase && !ownCoach && template.visibility === "PRIVATE" && !(await coachOwnsPeriod(template.coachId, period.id))) {
      return errorResponse("این برنامه خصوصی است و فقط برای شاگردان مربیِ سازنده‌اش قابل اختصاص است.", 403);
    }

    const now = new Date();
    if (!purchase && (!period.isActive || period.startDate > now || period.endDate < now)) return errorResponse("دوره شهریه انتخاب‌شده در حال حاضر فعال نیست.", 409);

    // خرید مستقل: یکتایی با tuitionItemId تضمین می‌شود (loadAssignablePurchase هم چک کرده).
    const existing = purchase ? null : await prisma.memberNutritionPlan.findUnique({ where: { memberId_tuitionPeriodId: { memberId, tuitionPeriodId } }, select: { id: true, title: true } });
    if (existing) return errorResponse(`برای این شاگرد در این دوره قبلاً برنامه غذایی «${existing.title}» ثبت شده است.`, 409);

    // هشدار نرم: هزینه‌ی برنامه پرداخت نشده؛ با confirmUnpaid=true می‌شود ادامه داد.
    // خرید مستقل خودش پرداخت‌شده است و نیازی به هشدار نیست.
    if (!purchase && body.confirmUnpaid !== true) {
      const payment = await checkPlanPayment(prisma, {
        tuitionPeriodId,
        planType: "NUTRITION_PLAN",
      });

      if (payment.unpaid) {
        return NextResponse.json(
          {
            error: payment.message,
            code: "PLAN_NOT_PAID",
            planType: "NUTRITION_PLAN",
            price: payment.price,
            requiresConfirmation: true,
          },
          { status: 409 }
        );
      }
    }

    const tplRounded = (v) => (v == null ? null : Math.round(v));
    const changedByUser = [
      ["targetCalories", tplRounded(template.targetCalories)],
      ["targetProtein", tplRounded(template.targetProtein)],
      ["targetCarbs", tplRounded(template.targetCarbs)],
      ["targetFat", tplRounded(template.targetFat)],
    ].some(([key, tplValue]) => requestedTargets[key] !== undefined && requestedTargets[key] !== tplValue);
    const hasAnyTarget =
      Object.values(requestedTargets).some((v) => v !== undefined) ||
      [template.targetCalories, template.targetProtein, template.targetCarbs, template.targetFat].some((v) => v != null);
    const targetMeta = hasAnyTarget
      ? { targetSource: changedByUser ? "manual" : "template", targetSetAt: new Date() }
      : {};

    const memberPlan = await prisma.$transaction(async (tx) => {
      const createdPlan = await tx.memberNutritionPlan.create({
        data: {
          templateId: template.id,
          memberId,
          // برنامه‌ی شاگرد به نام مربیِ اختصاص‌دهنده ثبت می‌شود (نه لزوماً سازنده‌ی قالب)
          // خرید مستقل: به نام مربیِ فروشنده (صاحب سهم) ثبت می‌شود.
          coachId: purchase ? purchase.tuition.coachId : ownCoach?.id ?? template.coachId,
          tuitionPeriodId: purchase ? null : tuitionPeriodId,
          tuitionItemId: purchase ? purchase.item.id : null,
          title: template.title,
          description: template.description,
          isActive: true,
          // هدف برنامه در لحظه‌ی اختصاص snapshot می‌شود؛ اگر از فرم اختصاص مقدار صریح آمده باشد، همان اولویت دارد.
          targetCalories: requestedTargets.targetCalories ?? (template.targetCalories == null ? null : Math.round(template.targetCalories)),
          targetProtein: requestedTargets.targetProtein ?? (template.targetProtein == null ? null : Math.round(template.targetProtein)),
          targetCarbs: requestedTargets.targetCarbs ?? (template.targetCarbs == null ? null : Math.round(template.targetCarbs)),
          targetFat: requestedTargets.targetFat ?? (template.targetFat == null ? null : Math.round(template.targetFat)),
          // منبع هدف: اگر مربی عددی را دستی عوض کرده «manual»، اگر از قالب آمده «template»
          ...targetMeta,
        },
      });

      for (const sourceDay of template.days) {
        const day = await tx.memberNutritionDay.create({ data: { memberPlanId: createdPlan.id, dayNumber: sourceDay.dayNumber } });
        for (const sourceMeal of sourceDay.meals) {
          const meal = await tx.memberNutritionMeal.create({ data: { dayId: day.id, type: sourceMeal.type, order: sourceMeal.order, note: sourceMeal.note } });
          const validItems = sourceMeal.items.filter((item) => item.food && item.unit);

          if (validItems.length) {
            await tx.memberNutritionMealItem.createMany({
              data: validItems.map((item) => ({
                mealId: meal.id,
                order: item.order,
                foodId: item.food.id,
                name: item.food.name,
                quantity: Number(item.quantity),
                unit: item.unit,
                note: item.note,
              })),
            });
          }
        }
      }

      return tx.memberNutritionPlan.findUnique({
        where: { id: createdPlan.id },
        include: { member: { select: { id: true, firstname: true, lastname: true } }, coach: { select: { id: true, firstname: true, lastname: true } }, tuitionPeriod: { select: { id: true, startDate: true, endDate: true } }, days: { orderBy: { dayNumber: "asc" }, include: { meals: { orderBy: { order: "asc" }, include: { items: { orderBy: { order: "asc" } } } } } } },
      });
    });

    return NextResponse.json({ message: "برنامه غذایی با موفقیت به شاگرد اختصاص داده شد.", memberPlan }, { status: 201 });
  } catch (error) {
    console.error("POST /api/nutrition-plans/[id]/assign", error);
    if (error?.code === "P2002") return errorResponse("برای این شاگرد و این دوره قبلاً برنامه غذایی ثبت شده است.", 409);
    return errorResponse("خطا در اختصاص برنامه غذایی به شاگرد.", 500);
  }
}
