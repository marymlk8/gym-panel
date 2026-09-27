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

async function getDayWithOwner(dayId) {
return prisma.nutritionPlanDay.findUnique({
where: {
id: dayId,
},
include: {
template: {
select: {
id: true,
coachId: true,
title: true,
},
},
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

async function checkOwnership(auth, day) {
if (!day) {
return {
response: NextResponse.json(
{
error: "روز برنامه غذایی پیدا نشد.",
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

if (Number(day.template.coachId) !== Number(coachId)) {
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
GET
دریافت وعده‌های یک روز
============================================================ */

export async function GET(request, { params }) {
const __auth = await requireAuth(["ADMIN", "COACH"]);

if (__auth.response) {
return __auth.response;
}

try {
const { dayId } = await params;
const parsedDayId = Number(dayId);


if (!Number.isInteger(parsedDayId) || parsedDayId <= 0) {
  return NextResponse.json(
    {
      error: "شناسه روز برنامه معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const day = await getDayWithOwner(parsedDayId);

const ownership = await checkOwnership(__auth, day);

if (ownership.response) {
  return ownership.response;
}

const meals = await prisma.nutritionMeal.findMany({
  where: {
    dayId: parsedDayId,
  },
  orderBy: {
    order: "asc",
  },
  include: {
    items: { orderBy: { order: "asc" }, include: { food: { select: { id: true, name: true, isActive: true } } } },
  },
});

return NextResponse.json(meals, {
  status: 200,
});


} catch (error) {
console.error(
"GET /api/nutrition-plans/days/[dayId]/meals error:",
error
);


return NextResponse.json(
  {
    error: "خطا در دریافت وعده‌های غذایی.",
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
POST
ساخت وعده جدید
============================================================ */

export async function POST(request, { params }) {
const __auth = await requireAuth(["ADMIN", "COACH"]);

if (__auth.response) {
return __auth.response;
}

try {
const { dayId } = await params;
const parsedDayId = Number(dayId);


if (!Number.isInteger(parsedDayId) || parsedDayId <= 0) {
  return NextResponse.json(
    {
      error: "شناسه روز برنامه معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const day = await getDayWithOwner(parsedDayId);

const ownership = await checkOwnership(__auth, day);

if (ownership.response) {
  return ownership.response;
}

const body = await request.json();

const type =
  typeof body.type === "string"
    ? body.type.trim().toUpperCase()
    : "";

const note =
  typeof body.note === "string"
    ? body.note.trim()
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

/*
  ترتیب وعده‌ها به صورت خودکار تعیین می‌شود.
  بنابراین UI نیازی به ارسال order ندارد.
*/

const lastMeal = await prisma.nutritionMeal.findFirst({
  where: {
    dayId: parsedDayId,
  },
  orderBy: {
    order: "desc",
  },
  select: {
    order: true,
  },
});

const nextOrder = (lastMeal?.order || 0) + 1;

const meal = await prisma.nutritionMeal.create({
  data: {
    dayId: parsedDayId,
    type,
    order: nextOrder,
    note: note || null,
  },
  include: {
    items: { orderBy: { order: "asc" }, include: { food: { select: { id: true, name: true, isActive: true } } } },
  },
});

return NextResponse.json(meal, {
  status: 201,
});


} catch (error) {
console.error(
"POST /api/nutrition-plans/days/[dayId]/meals error:",
error
);


return NextResponse.json(
  {
    error: "خطا در ایجاد وعده غذایی.",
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
