import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { canAccessNutritionTemplate } from "@/lib/nutrition/nutritionAccess";
import { validUnitsForFood, calculateItemNutrition, UNIT_LABELS } from "@/lib/nutrition/calculator";

async function getMeal(mealId) {
  return prisma.nutritionMeal.findUnique({
    where: {
      id: mealId,
    },
    include: {
      day: {
        include: {
          template: {
            select: {
              id: true,
              coachId: true,
              isActive: true,
            },
          },
        },
      },
    },
  });
}

/* =========================================================
GET
دریافت آیتم‌های یک وعده
========================================================= */

export async function GET(request, { params }) {
  const auth = await requireAuth([
    "ADMIN",
    "COACH",
  ]);

  if (auth.response) {
    return auth.response;
  }

  try {
    const { mealId: rawMealId } = await params;
    const mealId = Number(rawMealId);

    if (!Number.isInteger(mealId) || mealId <= 0) {
      return NextResponse.json(
        {
          error: "شناسه وعده معتبر نیست.",
        },
        { status: 400 }
      );
    }

    const meal = await getMeal(mealId);

    if (!meal) {
      return NextResponse.json(
        {
          error: "وعده غذایی پیدا نشد.",
        },
        { status: 404 }
      );
    }


    if (!(await canAccessNutritionTemplate(auth, meal.day.template.coachId))) {
      return NextResponse.json(
        { error: "دسترسی به این برنامه مجاز نیست." },
        { status: 403 }
      );
    }

    const items =
      await prisma.nutritionMealItem.findMany({
        where: {
          mealId,
        },

        orderBy: {
          order: "asc",
        },

        include: {
          food: {
            select: {
              id: true,
              name: true,
              isActive: true,
              baseUnit: true,
              servingUnit: true,
              servingBaseAmount: true,
              calories: true,
              protein: true,
              carbs: true,
              fat: true,
              fiber: true,
            },
          },
        },
      });

    /*
     * نام غذا از NutritionFood می‌آید.
     *
     * برای سازگاری با UI فعلی، name را نیز
     * در خروجی قرار می‌دهیم.
     */

    const result = items.map((item) => ({
  id: item.id,
  mealId: item.mealId,
  foodId: item.foodId,
  order: item.order,
  name: item.food.name,
  quantity: item.quantity,
  unit: item.unit,
  note: item.note,
  food: item.food,
  nutrition: calculateItemNutrition(item.food, item.quantity, item.unit),
}));

    return NextResponse.json(
      result,
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "GET /api/nutrition-plans/meals/[mealId]/items error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "خطا در دریافت آیتم‌های وعده.",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : undefined,
      },
      { status: 500 }
    );
  }
}

/* =========================================================
POST
افزودن آیتم غذایی بر اساس NutritionFood
========================================================= */

export async function POST(request, { params }) {
  const auth = await requireAuth([
    "ADMIN",
    "COACH",
  ]);

  if (auth.response) {
    return auth.response;
  }

  try {
    const { mealId: rawMealId } = await params;
    const mealId = Number(rawMealId);

    if (!Number.isInteger(mealId) || mealId <= 0) {
      return NextResponse.json(
        {
          error: "شناسه وعده معتبر نیست.",
        },
        { status: 400 }
      );
    }

    const meal = await getMeal(mealId);

    if (!meal) {
      return NextResponse.json(
        {
          error: "وعده غذایی پیدا نشد.",
        },
        { status: 404 }
      );
    }


    if (!(await canAccessNutritionTemplate(auth, meal.day.template.coachId))) {
      return NextResponse.json(
        { error: "دسترسی به این برنامه مجاز نیست." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const foodId = Number(body?.foodId);
    const quantity = Number(body?.quantity);
    const unit = typeof body?.unit === "string" ? body.unit.trim() : "";
    const note =
      typeof body?.note === "string" &&
      body.note.trim()
        ? body.note.trim()
        : null;

    /* -------------------------------------------------------
       اعتبارسنجی foodId
    ------------------------------------------------------- */

    if (!Number.isInteger(foodId) || foodId <= 0) {
      return NextResponse.json(
        {
          error:
            "ماده غذایی را انتخاب کنید.",
        },
        { status: 400 }
      );
    }
    /* -------------------------------------------------------
       بررسی وجود ماده غذایی
    ------------------------------------------------------- */

    const food =
      await prisma.nutritionFood.findFirst({
        where: {
          id: foodId,
          isActive: true,
        },

        select: {
          id: true,
          name: true,
          isActive: true,
          baseUnit: true,
          servingUnit: true,
          servingBaseAmount: true,
          calories: true,
          protein: true,
          carbs: true,
          fat: true,
          fiber: true,
        },
      });

    if (!food) {
      return NextResponse.json(
        {
          error:
            "ماده غذایی انتخاب‌شده پیدا نشد یا غیرفعال است.",
        },
        { status: 404 }
      );
    }

    /* -------------------------------------------------------
       اعتبارسنجی واحد — فقط واحد پایه یا واحد سرو همین غذا مجاز است
       (برای محاسبه‌ی دقیق کالری)
    ------------------------------------------------------- */

    const acceptableUnits = validUnitsForFood(food);

    if (!acceptableUnits.includes(unit)) {
      return NextResponse.json(
        {
          error: `واحد این ماده غذایی باید یکی از این‌ها باشد: ${acceptableUnits.map((u) => UNIT_LABELS[u] || u).join(" یا ")}`,
        },
        { status: 400 }
      );
    }

    /* -------------------------------------------------------
       اعتبارسنجی مقدار
    ------------------------------------------------------- */

    if (!Number.isFinite(quantity) || quantity <= 0) {
      return NextResponse.json(
        {
          error:
            "مقدار ماده غذایی باید عددی بزرگ‌تر از صفر باشد.",
        },
        { status: 400 }
      );
    }

    /* -------------------------------------------------------
       اعتبارسنجی توضیحات
    ------------------------------------------------------- */

    if (note && note.length > 500) {
      return NextResponse.json(
        {
          error:
            "توضیح آیتم نباید بیشتر از ۵۰۰ کاراکتر باشد.",
        },
        { status: 400 }
      );
    }

    /* -------------------------------------------------------
       تعیین order
       آخرین آیتم + 1
    ------------------------------------------------------- */

    const lastItem =
      await prisma.nutritionMealItem.findFirst({
        where: {
          mealId,
        },

        orderBy: {
          order: "desc",
        },

        select: {
          order: true,
        },
      });

    const nextOrder =
      lastItem
        ? lastItem.order + 1
        : 1;

    /* -------------------------------------------------------
       ذخیره آیتم
    ------------------------------------------------------- */

    const item =
      await prisma.nutritionMealItem.create({
        data: {
  mealId,
  foodId: food.id,
  order: nextOrder,
  quantity,
  unit,
  note,
   name: food.name,
},

        include: {
          food: {
            select: {
              id: true,
              name: true,
              isActive: true,
              baseUnit: true,
              servingUnit: true,
              servingBaseAmount: true,
              calories: true,
              protein: true,
              carbs: true,
              fat: true,
              fiber: true,
            },
          },
        },
      });

    /*
     * name فقط برای خروجی API است.
     * در دیتابیس داخل NutritionMealItem ذخیره نمی‌شود.
     */

    return NextResponse.json(
  {
    id: item.id,
    mealId: item.mealId,
    foodId: item.foodId,
    order: item.order,
    name: item.food.name,
    quantity: item.quantity,
    unit: item.unit,
    note: item.note,
    food: item.food,
    nutrition: calculateItemNutrition(item.food, item.quantity, item.unit),
  },
  { status: 201 }
);
  } catch (error) {
    console.error(
      "POST /api/nutrition-plans/meals/[mealId]/items error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "خطا در ذخیره آیتم غذایی.",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : undefined,
      },
      { status: 500 }
    );
  }
}
