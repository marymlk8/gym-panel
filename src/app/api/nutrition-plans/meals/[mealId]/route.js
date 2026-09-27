import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const MEAL_TYPES = [
"BREAKFAST",
"SNACK_1",
"LUNCH",
"SNACK_2",
"DINNER",
"SUPPLEMENTS",
];

async function getMealWithOwner(mealId) {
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
title: true,
},
},
},
},
items: { orderBy: { order: "asc" }, include: { food: { select: { id: true, name: true, isActive: true } } } },
},
});
}

async function getCoachId(auth) {
const username =
auth?.user?.username ||
auth?.session?.user?.username ||
auth?.username ||
null;

if (!username) {
return null;
}

const coach = await prisma.coach.findFirst({
where: {
user: {
username,
},
},
select: {
id: true,
},
});

return coach?.id || null;
}

async function checkOwnership(auth, meal) {
if (!meal) {
return {
response: NextResponse.json(
{
error: "وعده غذایی پیدا نشد.",
},
{
status: 404,
}
),
};
}

if (auth?.user?.role === "ADMIN") {
return {
response: null,
};
}

const coachId = await getCoachId(auth);

if (!coachId) {
return {
response: NextResponse.json(
{
error: "پروفایل مربی پیدا نشد.",
},
{
status: 403,
}
),
};
}

if (
Number(meal.day.template.coachId) !==
Number(coachId)
) {
return {
response: NextResponse.json(
{
error: "شما اجازه دسترسی به این برنامه غذایی را ندارید.",
},
{
status: 403,
}
),
};
}

return {
response: null,
};
}

/* ============================================================
PATCH
============================================================ */

export async function PATCH(request, { params }) {
const __auth = await requireAuth(["ADMIN", "COACH"]);

if (__auth.response) {
return __auth.response;
}

try {
const { mealId } = await params;
const parsedMealId = Number(mealId);


if (
  !Number.isInteger(parsedMealId) ||
  parsedMealId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه وعده معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const meal = await getMealWithOwner(parsedMealId);

const ownership = await checkOwnership(
  __auth,
  meal
);

if (ownership.response) {
  return ownership.response;
}

const body = await request.json();

const data = {};

if (body.type !== undefined) {
  const type =
    typeof body.type === "string"
      ? body.type.trim().toUpperCase()
      : "";

  if (!MEAL_TYPES.includes(type)) {
    return NextResponse.json(
      {
        error: "نوع وعده غذایی معتبر نیست.",
      },
      {
        status: 400,
      }
    );
  }

  data.type = type;
}

if (body.note !== undefined) {
  if (
    body.note !== null &&
    typeof body.note !== "string"
  ) {
    return NextResponse.json(
      {
        error: "توضیح وعده معتبر نیست.",
      },
      {
        status: 400,
      }
    );
  }

  data.note =
    typeof body.note === "string"
      ? body.note.trim() || null
      : null;
}

if (body.order !== undefined) {
  const order = Number(body.order);

  if (
    !Number.isInteger(order) ||
    order <= 0
  ) {
    return NextResponse.json(
      {
        error: "ترتیب وعده معتبر نیست.",
      },
      {
        status: 400,
      }
    );
  }

  data.order = order;
}

if (Object.keys(data).length === 0) {
  return NextResponse.json(
    {
      error: "هیچ تغییری برای ذخیره ارسال نشده است.",
    },
    {
      status: 400,
    }
  );
}

/*
  اگر order تغییر کند و order مقصد قبلاً وجود داشته باشد،
  موقتاً ترتیب‌ها را منفی می‌کنیم تا unique constraint
  باعث خطا نشود.
*/

const updatedMeal = await prisma.$transaction(
  async (tx) => {
    if (
      data.order !== undefined &&
      data.order !== meal.order
    ) {
      const meals = await tx.nutritionMeal.findMany({
        where: {
          dayId: meal.dayId,
        },
        orderBy: {
          order: "asc",
        },
      });

      const remainingMeals = meals.filter(
        (item) => item.id !== meal.id
      );

      await Promise.all(
        remainingMeals.map((item, index) =>
          tx.nutritionMeal.update({
            where: {
              id: item.id,
            },
            data: {
              order: -(index + 1),
            },
          })
        )
      );

      const targetIndex = Math.min(
        data.order - 1,
        remainingMeals.length
      );

      remainingMeals.splice(
        targetIndex,
        0,
        meal
      );

      await Promise.all(
        remainingMeals.map((item, index) =>
          tx.nutritionMeal.update({
            where: {
              id: item.id,
            },
            data: {
              order: index + 1,
            },
          })
        )
      );

      delete data.order;

      return tx.nutritionMeal.update({
        where: {
          id: meal.id,
        },
        data,
        include: {
          items: { orderBy: { order: "asc" }, include: { food: { select: { id: true, name: true, isActive: true } } } },
        },
      });
    }

    return tx.nutritionMeal.update({
      where: {
        id: meal.id,
      },
      data,
      include: {
        items: { orderBy: { order: "asc" }, include: { food: { select: { id: true, name: true, isActive: true } } } },
      },
    });
  }
);

return NextResponse.json(updatedMeal, {
  status: 200,
});


} catch (error) {
console.error(
"PATCH /api/nutrition-plans/meals/[mealId] error:",
error
);


return NextResponse.json(
  {
    error: "خطا در ویرایش وعده غذایی.",
    details:
      process.env.NODE_ENV === "development"
        ? error.message
        : undefined,
  },
  {
    status: 500,
  }
);


}
}

/* ============================================================
DELETE
============================================================ */

export async function DELETE(request, { params }) {
const __auth = await requireAuth(["ADMIN", "COACH"]);

if (__auth.response) {
return __auth.response;
}

try {
const { mealId } = await params;
const parsedMealId = Number(mealId);


if (
  !Number.isInteger(parsedMealId) ||
  parsedMealId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه وعده معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const meal = await getMealWithOwner(parsedMealId);

const ownership = await checkOwnership(
  __auth,
  meal
);

if (ownership.response) {
  return ownership.response;
}

await prisma.$transaction(async (tx) => {
  await tx.nutritionMeal.delete({
    where: {
      id: parsedMealId,
    },
  });

  const remainingMeals =
    await tx.nutritionMeal.findMany({
      where: {
        dayId: meal.dayId,
      },
      orderBy: {
        order: "asc",
      },
    });

  /*
    چون [dayId, order] unique است،
    ابتدا ترتیب را منفی می‌کنیم.
  */

  await Promise.all(
    remainingMeals.map((item, index) =>
      tx.nutritionMeal.update({
        where: {
          id: item.id,
        },
        data: {
          order: -(index + 1),
        },
      })
    )
  );

  await Promise.all(
    remainingMeals.map((item, index) =>
      tx.nutritionMeal.update({
        where: {
          id: item.id,
        },
        data: {
          order: index + 1,
        },
      })
    )
  );
});

return NextResponse.json(
  {
    success: true,
    message: "وعده غذایی حذف شد.",
  },
  {
    status: 200,
  }
);


} catch (error) {
console.error(
"DELETE /api/nutrition-plans/meals/[mealId] error:",
error
);


return NextResponse.json(
  {
    error: "خطا در حذف وعده غذایی.",
    details:
      process.env.NODE_ENV === "development"
        ? error.message
        : undefined,
  },
  {
    status: 500,
  }
);


}
}
