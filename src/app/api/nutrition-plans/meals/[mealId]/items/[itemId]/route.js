import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { canAccessNutritionTemplate } from "@/lib/nutrition/nutritionAccess";
import { validUnitsForFood, calculateItemNutrition, UNIT_LABELS } from "@/lib/nutrition/calculator";

const FOOD_SELECT = {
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
};

async function getItem(mealId, itemId) {
return prisma.nutritionMealItem.findFirst({
where: {
id: itemId,
mealId,
},


include: {
  food: { select: FOOD_SELECT },
  meal: {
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
  },
},


});
}

/* =========================================================
PATCH
ویرایش مستقل آیتم
========================================================= */

export async function PATCH(
request,
{ params }
) {
const auth = await requireAuth([
"ADMIN",
"COACH",
]);

if (auth.response) {
return auth.response;
}

try {
const {
mealId: rawMealId,
itemId: rawItemId,
} = await params;


const mealId = Number(rawMealId);
const itemId = Number(rawItemId);

if (
  !Number.isInteger(mealId) ||
  mealId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه وعده معتبر نیست.",
    },
    { status: 400 }
  );
}

if (
  !Number.isInteger(itemId) ||
  itemId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه آیتم معتبر نیست.",
    },
    { status: 400 }
  );
}

const item =
  await getItem(
    mealId,
    itemId
  );

if (!item) {
  return NextResponse.json(
    {
      error:
        "آیتم غذایی پیدا نشد.",
    },
    { status: 404 }
  );
}

if (!(await canAccessNutritionTemplate(auth, item.meal.day.template.coachId))) {
  return NextResponse.json(
    { error: "دسترسی به این برنامه مجاز نیست." },
    { status: 403 }
  );
}

const body = await request.json();

const data = {};

/* -------------------------------------------------------
   ماده غذایی (foodId)
------------------------------------------------------- */

if (
  Object.prototype.hasOwnProperty.call(
    body,
    "foodId"
  )
) {
  const foodId = Number(body.foodId);

  if (!Number.isInteger(foodId) || foodId <= 0) {
    return NextResponse.json(
      { error: "ماده غذایی معتبر نیست." },
      { status: 400 }
    );
  }

  const food = await prisma.nutritionFood.findFirst({
    where: { id: foodId, isActive: true },
    select: FOOD_SELECT,
  });

  if (!food) {
    return NextResponse.json(
      { error: "ماده غذایی پیدا نشد یا غیرفعال است." },
      { status: 404 }
    );
  }

  data.foodId = food.id;
  data.__effectiveFood = food;
}

/* -------------------------------------------------------
   مقدار
------------------------------------------------------- */

if (
  Object.prototype.hasOwnProperty.call(
    body,
    "quantity"
  )
) {
  const quantity = Number(body.quantity);

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return NextResponse.json(
      {
        error:
          "مقدار ماده غذایی باید عددی بزرگ‌تر از صفر باشد.",
      },
      { status: 400 }
    );
  }

  data.quantity = quantity;
}
/* -------------------------------------------------------
   واحد
------------------------------------------------------- */

if (
  Object.prototype.hasOwnProperty.call(
    body,
    "unit"
  )
) {
  data.unit =
    typeof body.unit === "string"
      ? body.unit.trim()
      : "";
}

/* -------------------------------------------------------
   اعتبارسنجی نهایی واحد در برابر ماده‌ی غذایی مؤثر
   (چه در همین درخواست تغییر کرده باشد چه از قبل ثبت شده)
------------------------------------------------------- */

if (data.unit !== undefined || data.foodId !== undefined) {
  const effectiveFood = data.__effectiveFood || item.food;
  const effectiveUnit = data.unit !== undefined ? data.unit : item.unit;
  const acceptableUnits = validUnitsForFood(effectiveFood);

  if (!acceptableUnits.includes(effectiveUnit)) {
    return NextResponse.json(
      {
        error: `واحد این ماده غذایی باید یکی از این‌ها باشد: ${acceptableUnits.map((u) => UNIT_LABELS[u] || u).join(" یا ")}`,
      },
      { status: 400 }
    );
  }
}

delete data.__effectiveFood;
/* -------------------------------------------------------
   توضیح
------------------------------------------------------- */

if (
  Object.prototype.hasOwnProperty.call(
    body,
    "note"
  )
) {
  if (
    body.note !== null &&
    typeof body.note !== "string"
  ) {
    return NextResponse.json(
      {
        error:
          "توضیح آیتم معتبر نیست.",
      },
      { status: 400 }
    );
  }

  const note =
    typeof body.note === "string"
      ? body.note.trim()
      : "";

  if (note.length > 500) {
    return NextResponse.json(
      {
        error:
          "توضیح آیتم نباید بیشتر از ۵۰۰ کاراکتر باشد.",
      },
      { status: 400 }
    );
  }

  data.note = note || null;
}

/* -------------------------------------------------------
   order
   در صورت نیاز برای جابه‌جایی آیتم
------------------------------------------------------- */

if (
  Object.prototype.hasOwnProperty.call(
    body,
    "order"
  )
) {
  const order =
    Number(body.order);

  if (
    !Number.isInteger(order) ||
    order <= 0
  ) {
    return NextResponse.json(
      {
        error:
          "ترتیب آیتم معتبر نیست.",
      },
      { status: 400 }
    );
  }

  const existingOrder =
    await prisma.nutritionMealItem.findFirst(
      {
        where: {
          mealId,
          order,
          id: {
            not: itemId,
          },
        },

        select: {
          id: true,
        },
      }
    );

  if (existingOrder) {
    return NextResponse.json(
      {
        error:
          "این جایگاه قبلاً برای آیتم دیگری استفاده شده است.",
      },
      { status: 409 }
    );
  }

  data.order = order;
}

if (
  Object.keys(data).length === 0
) {
  return NextResponse.json(
    {
      error:
        "هیچ تغییری برای ذخیره ارسال نشده است.",
    },
    { status: 400 }
  );
}

const updated =
  await prisma.nutritionMealItem.update({
    where: {
      id: itemId,
    },

    data,

    include: {
      food: {
        select: FOOD_SELECT,
      },
    },
  });

return NextResponse.json(
  {
    ...updated,
    name: updated.food.name,
    nutrition: calculateItemNutrition(updated.food, updated.quantity, updated.unit),
  },
  { status: 200 }
);


} catch (error) {
console.error(
"PATCH /api/nutrition-plans/meals/[mealId]/items/[itemId] error:",
error
);


return NextResponse.json(
  {
    error:
      "خطا در ویرایش آیتم غذایی.",
    details:
      process.env.NODE_ENV ===
      "development"
        ? error.message
        : undefined,
  },
  { status: 500 }
);


}
}

/* =========================================================
DELETE
حذف مستقل آیتم
========================================================= */

export async function DELETE(
request,
{ params }
) {
const auth = await requireAuth([
"ADMIN",
"COACH",
]);

if (auth.response) {
return auth.response;
}

try {
const {
mealId: rawMealId,
itemId: rawItemId,
} = await params;


const mealId = Number(rawMealId);
const itemId = Number(rawItemId);

if (
  !Number.isInteger(mealId) ||
  mealId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه وعده معتبر نیست.",
    },
    { status: 400 }
  );
}

if (
  !Number.isInteger(itemId) ||
  itemId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه آیتم معتبر نیست.",
    },
    { status: 400 }
  );
}

const item =
  await getItem(
    mealId,
    itemId
  );

if (!item) {
  return NextResponse.json(
    {
      error:
        "آیتم غذایی پیدا نشد.",
    },
    { status: 404 }
  );
}

if (!(await canAccessNutritionTemplate(auth, item.meal.day.template.coachId))) {
  return NextResponse.json(
    { error: "دسترسی به این برنامه مجاز نیست." },
    { status: 403 }
  );
}

await prisma.nutritionMealItem.delete({
  where: {
    id: itemId,
  },
});

/*
 * بعد از حذف، orderها را دوباره مرتب می‌کنیم
 * تا ترتیب 1،2،3،... باقی بماند.
 */

const remaining =
  await prisma.nutritionMealItem.findMany({
    where: {
      mealId,
    },

    orderBy: {
      order: "asc",
    },

    select: {
      id: true,
      order: true,
    },
  });

/*
 * چون روی [mealId, order] unique داریم،
 * ابتدا orderها را به مقادیر موقت منتقل می‌کنیم
 * و سپس ترتیب نهایی را ثبت می‌کنیم.
 */

await prisma.$transaction(
  async (tx) => {
    for (
      let index = 0;
      index < remaining.length;
      index += 1
    ) {
      await tx.nutritionMealItem.update({
        where: {
          id: remaining[index].id,
        },

        data: {
          order:
            -(index + 1),
        },
      });
    }

    for (
      let index = 0;
      index < remaining.length;
      index += 1
    ) {
      await tx.nutritionMealItem.update({
        where: {
          id: remaining[index].id,
        },

        data: {
          order:
            index + 1,
        },
      });
    }
  }
);

return NextResponse.json(
  {
    success: true,
    deletedId: itemId,
  },
  { status: 200 }
);


} catch (error) {
console.error(
"DELETE /api/nutrition-plans/meals/[mealId]/items/[itemId] error:",
error
);


return NextResponse.json(
  {
    error:
      "خطا در حذف آیتم غذایی.",
    details:
      process.env.NODE_ENV ===
      "development"
        ? error.message
        : undefined,
  },
  { status: 500 }
);


}
}
