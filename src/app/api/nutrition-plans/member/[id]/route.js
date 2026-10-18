import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope, coachOwnsPeriod } from "@/lib/auth/coachGuard";
import { validUnitsForFood } from "@/lib/nutrition/calculator";
import { NUTRITION_MEALS } from "@/lib/nutrition/nutritionPlan";
import {
  FOOD_SELECT,
  getMemberPlan,
  intInRange,
  toPlain,
  withTotals,
} from "@/lib/nutrition/memberNutritionPlan";

// این مسیر عمداً زیر /api/nutrition-plans است تا نقش مربی (طبق proxy.js) به آن دسترسی داشته باشد.
// GET /api/nutrition-plans/member/[id]   → نسخه‌ی اختصاصی شاگرد (id = شناسه‌ی MemberNutritionPlan)
// PATCH /api/nutrition-plans/member/[id] → ویرایش عنوان/توضیح/هدف کالری و (اختیاری) کل روزها

const READ_ROLES = ["ADMIN", "RECEPTION", "COACH"];
const WRITE_ROLES = ["ADMIN", "COACH"];

const MAX_DAYS = 31;
const MAX_MEALS_PER_DAY = 12;
const MAX_ITEMS_PER_MEAL = 40;

function fail(error, status = 400) {
  return NextResponse.json({ error }, { status });
}

async function planIdFrom(params) {
  const { id } = await params;
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * ادمین/منشی: آزاد. مربی: فقط برنامه‌ی خودش یا برنامه‌ی شاگردِ دوره‌ای که در کلاس خودش است.
 * خروجی: null اگر مجاز است، وگرنه Response
 */
async function checkAccess(user, plan) {
  if (user.role !== "COACH") return null;

  const scope = await resolveCoachScope(user);
  if (scope.response) return scope.response;

  const allowed =
    plan.coachId === scope.coachId ||
    (plan.tuitionPeriodId != null && (await coachOwnsPeriod(scope.coachId, plan.tuitionPeriodId)));

  return allowed ? null : fail("این برنامه متعلق به شاگردان شما نیست.", 403);
}

function text(value, max) {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  if (!s) return null;
  return s.slice(0, max);
}

/**
 * اعتبارسنجی و پاک‌سازی روزها. اگر خطا باشد { error } برمی‌گرداند.
 * غذاها از دیتابیس خوانده می‌شوند تا واحد و فعال/تأییدبودن هر ماده کنترل شود.
 */
async function normalizeDays(rawDays, existingFoodIds) {
  if (!Array.isArray(rawDays)) return { error: "ساختار روزها معتبر نیست." };
  if (rawDays.length > MAX_DAYS) return { error: `حداکثر ${MAX_DAYS} روز مجاز است.` };

  const days = [];
  const seenDayNumbers = new Set();
  const foodIds = new Set();

  for (const rawDay of rawDays) {
    const dayNumber = Number(rawDay?.dayNumber);
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > MAX_DAYS) {
      return { error: "شماره‌ی روز نامعتبر است." };
    }
    if (seenDayNumbers.has(dayNumber)) {
      return { error: `روز ${dayNumber} بیش از یک بار ارسال شده است.` };
    }
    seenDayNumbers.add(dayNumber);

    const rawMeals = Array.isArray(rawDay.meals) ? rawDay.meals : [];
    if (rawMeals.length > MAX_MEALS_PER_DAY) {
      return { error: `تعداد وعده‌های روز ${dayNumber} بیش از حد مجاز است.` };
    }

    const meals = [];
    for (const rawMeal of rawMeals) {
      if (!NUTRITION_MEALS.includes(rawMeal?.type)) {
        return { error: `نوع وعده در روز ${dayNumber} نامعتبر است.` };
      }

      const rawItems = Array.isArray(rawMeal.items) ? rawMeal.items : [];
      if (rawItems.length > MAX_ITEMS_PER_MEAL) {
        return { error: `تعداد موارد یک وعده در روز ${dayNumber} بیش از حد مجاز است.` };
      }

      const items = [];
      for (const rawItem of rawItems) {
        const foodId = Number(rawItem?.foodId);
        const quantity = Number(rawItem?.quantity);
        if (!Number.isInteger(foodId) || foodId <= 0) {
          return { error: `ماده‌ی غذایی در روز ${dayNumber} نامعتبر است.` };
        }
        if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
          return { error: `مقدار یکی از مواد غذایی روز ${dayNumber} نامعتبر است.` };
        }
        foodIds.add(foodId);
        items.push({
          foodId,
          quantity,
          unit: String(rawItem.unit || ""),
          note: text(rawItem.note, 300),
        });
      }

      meals.push({ type: rawMeal.type, note: text(rawMeal.note, 500), items });
    }

    // ترتیب وعده‌ها همیشه صبحانه → … → مکمل‌ها
    meals.sort(
      (a, b) => NUTRITION_MEALS.indexOf(a.type) - NUTRITION_MEALS.indexOf(b.type)
    );

    days.push({ dayNumber, meals });
  }

  days.sort((a, b) => a.dayNumber - b.dayNumber);

  const foods = foodIds.size
    ? await prisma.nutritionFood.findMany({
        where: { id: { in: [...foodIds] } },
        select: FOOD_SELECT,
      })
    : [];
  const foodMap = new Map(foods.map((f) => [f.id, f]));

  for (const day of days) {
    for (const meal of day.meals) {
      for (const item of meal.items) {
        const food = foodMap.get(item.foodId);
        if (!food) return { error: "یکی از مواد غذایی پیدا نشد." };

        // غذای غیرفعال/تأییدنشده فقط اگر از قبل در همین برنامه بوده مجاز است
        const usable = (food.isActive && food.isApproved) || existingFoodIds.has(food.id);
        if (!usable) return { error: `«${food.name}» در حال حاضر قابل استفاده نیست.` };

        if (!validUnitsForFood(food).includes(item.unit)) {
          return { error: `واحد انتخاب‌شده برای «${food.name}» معتبر نیست.` };
        }
        item.name = food.name;
      }
    }
  }

  return { days };
}

export async function GET(_request, { params }) {
  const auth = await requireAuth(READ_ROLES);
  if (auth.response) return auth.response;

  try {
    const id = await planIdFrom(params);
    if (!id) return fail("شناسه‌ی برنامه معتبر نیست.");

    const plan = await getMemberPlan(id);
    if (!plan) return fail("برنامه‌ی غذایی شاگرد پیدا نشد.", 404);

    const denied = await checkAccess(auth.user, plan);
    if (denied) return denied;

    return NextResponse.json(toPlain(withTotals(plan)));
  } catch (error) {
    console.error("GET /api/nutrition-plans/member/[id]", error);
    return fail("خطا در دریافت برنامه‌ی غذایی شاگرد.", 500);
  }
}

export async function PATCH(request, { params }) {
  const auth = await requireAuth(WRITE_ROLES);
  if (auth.response) return auth.response;

  try {
    const id = await planIdFrom(params);
    if (!id) return fail("شناسه‌ی برنامه معتبر نیست.");

    const body = await request.json();

    const plan = await getMemberPlan(id);
    if (!plan) return fail("برنامه‌ی غذایی شاگرد پیدا نشد.", 404);

    const denied = await checkAccess(auth.user, plan);
    if (denied) return denied;

    // جلوگیری از بازنویسی بی‌صدای تغییرات یک نفر دیگر (دو تب / دو کاربر)
    if (body.expectedUpdatedAt) {
      const expected = new Date(body.expectedUpdatedAt).getTime();
      if (Number.isFinite(expected) && expected !== plan.updatedAt.getTime()) {
        return fail(
          "این برنامه در این فاصله تغییر کرده است. صفحه را تازه کنید و دوباره ویرایش کنید.",
          409
        );
      }
    }

    const data = {};

    if (body.title !== undefined) {
      const title = text(body.title, 200);
      if (!title) return fail("نام برنامه نمی‌تواند خالی باشد.");
      data.title = title;
    }
    if (body.description !== undefined) data.description = text(body.description, 2000);
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);

    // هدف کالری و ماکرو: خالی = پاک کردن هدف. بازه‌ها با /api/members/[id]/nutrition-target یکی است.
    const targetRanges = {
      targetCalories: ["کالری هدف", 800, 6000],
      targetProtein: ["پروتئین هدف", 0, 500],
      targetCarbs: ["کربوهیدرات هدف", 0, 1000],
      targetFat: ["چربی هدف", 0, 400],
    };
    for (const [key, [label, min, max]] of Object.entries(targetRanges)) {
      if (body[key] === undefined) continue;
      if (body[key] === null || body[key] === "") {
        data[key] = null;
        continue;
      }
      const value = intInRange(body[key], min, max);
      if (value == null) return fail(`${label} باید عددی بین ${min} تا ${max} باشد.`);
      data[key] = value;
    }

    // اگر کاربر هر عدد هدف را واقعاً عوض کرده باشد، منبع «دستی» ثبت می‌شود
    if (Object.keys(targetRanges).some((key) => key in data && data[key] !== plan[key])) {
      data.targetSource = "manual";
      data.targetSetAt = new Date();
    }

    let days = null;
    if (body.days !== undefined) {
      const existingFoodIds = new Set(
        plan.days.flatMap((d) => d.meals.flatMap((m) => m.items.map((i) => i.foodId)))
      );
      const result = await normalizeDays(body.days, existingFoodIds);
      if (result.error) return fail(result.error);
      days = result.days;
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.memberNutritionPlan.update({ where: { id }, data });

        if (days) {
          // کل روزها جایگزین می‌شود (Cascade روی وعده‌ها و آیتم‌ها)
          await tx.memberNutritionDay.deleteMany({ where: { memberPlanId: id } });

          for (const day of days) {
            await tx.memberNutritionDay.create({
              data: {
                memberPlanId: id,
                dayNumber: day.dayNumber,
                meals: {
                  create: day.meals.map((meal, mealIndex) => ({
                    type: meal.type,
                    order: mealIndex + 1,
                    note: meal.note,
                    items: {
                      create: meal.items.map((item, itemIndex) => ({
                        order: itemIndex + 1,
                        foodId: item.foodId,
                        name: item.name,
                        quantity: item.quantity,
                        unit: item.unit,
                        note: item.note,
                      })),
                    },
                  })),
                },
              },
            });
          }
        }
      },
      { timeout: 30000, maxWait: 10000 }
    );

    const updated = await getMemberPlan(id);
    return NextResponse.json(toPlain(withTotals(updated)));
  } catch (error) {
    console.error("PATCH /api/nutrition-plans/member/[id]", error);
    return fail("خطا در ذخیره‌ی برنامه‌ی غذایی شاگرد.", 500);
  }
}
