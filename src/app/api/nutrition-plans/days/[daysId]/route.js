import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const DURATION_LIMITS = {
WEEKLY: 7,
THIRTY_DAYS: 30,
};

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

async function getDay(dayId) {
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
duration: true,
},
},
meals: {
orderBy: {
order: "asc",
},
include: {
items: { orderBy: { order: "asc" }, include: { food: { select: { id: true, name: true, isActive: true } } } },
},
},
},
});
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

if (
Number(day.template.coachId) !==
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
GET
دریافت یک روز
============================================================ */

export async function GET(request, { params }) {
const __auth = await requireAuth(["ADMIN", "COACH"]);

if (__auth.response) {
return __auth.response;
}

try {
const { dayId } = await params;
const parsedDayId = Number(dayId);


if (
  !Number.isInteger(parsedDayId) ||
  parsedDayId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه روز معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const day = await getDay(parsedDayId);

const ownership = await checkOwnership(
  __auth,
  day
);

if (ownership.response) {
  return ownership.response;
}

return NextResponse.json(day, {
  status: 200,
});


} catch (error) {
console.error(
"GET /api/nutrition-plans/days/[dayId] error:",
error
);


return NextResponse.json(
  {
    error: "خطا در دریافت روز برنامه غذایی.",
  },
  {
    status: 500,
  }
);


}
}

/* ============================================================
PATCH
ویرایش روز
============================================================ */

export async function PATCH(request, { params }) {
const __auth = await requireAuth(["ADMIN", "COACH"]);

if (__auth.response) {
return __auth.response;
}

try {
const { dayId } = await params;
const parsedDayId = Number(dayId);


if (
  !Number.isInteger(parsedDayId) ||
  parsedDayId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه روز معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const day = await getDay(parsedDayId);

const ownership = await checkOwnership(
  __auth,
  day
);

if (ownership.response) {
  return ownership.response;
}

const body = await request.json();

if (body.dayNumber === undefined) {
  return NextResponse.json(
    {
      error: "شماره روز برای ویرایش ارسال نشده است.",
    },
    {
      status: 400,
    }
  );
}

const dayNumber = Number(body.dayNumber);

if (
  !Number.isInteger(dayNumber) ||
  dayNumber <= 0
) {
  return NextResponse.json(
    {
      error: "شماره روز باید یک عدد صحیح مثبت باشد.",
    },
    {
      status: 400,
    }
  );
}

const maxDays =
  DURATION_LIMITS[day.template.duration];

if (!maxDays || dayNumber > maxDays) {
  return NextResponse.json(
    {
      error:
        day.template.duration === "WEEKLY"
          ? "برنامه هفتگی فقط می‌تواند ۷ روز داشته باشد."
          : "برنامه ۳۰ روزه فقط می‌تواند ۳۰ روز داشته باشد.",
    },
    {
      status: 400,
    }
  );
}

if (dayNumber !== day.dayNumber) {
  const duplicate =
    await prisma.nutritionPlanDay.findUnique({
      where: {
        templateId_dayNumber: {
          templateId: day.templateId,
          dayNumber,
        },
      },
      select: {
        id: true,
      },
    });

  if (
    duplicate &&
    Number(duplicate.id) !== Number(day.id)
  ) {
    return NextResponse.json(
      {
        error: `روز ${dayNumber} قبلاً برای این برنامه ثبت شده است.`,
      },
      {
        status: 409,
      }
    );
  }
}

const updatedDay =
  await prisma.nutritionPlanDay.update({
    where: {
      id: parsedDayId,
    },
    data: {
      dayNumber,
    },
    include: {
      meals: {
        orderBy: {
          order: "asc",
        },
        include: {
          items: { orderBy: { order: "asc" }, include: { food: { select: { id: true, name: true, isActive: true } } } },
        },
      },
    },
  });

return NextResponse.json(updatedDay, {
  status: 200,
});


} catch (error) {
console.error(
"PATCH /api/nutrition-plans/days/[dayId] error:",
error
);


if (error?.code === "P2002") {
  return NextResponse.json(
    {
      error: "این شماره روز قبلاً استفاده شده است.",
    },
    {
      status: 409,
    }
  );
}

return NextResponse.json(
  {
    error: "خطا در ویرایش روز برنامه غذایی.",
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
const { dayId } = await params;
const parsedDayId = Number(dayId);


if (
  !Number.isInteger(parsedDayId) ||
  parsedDayId <= 0
) {
  return NextResponse.json(
    {
      error: "شناسه روز معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const day = await getDay(parsedDayId);

const ownership = await checkOwnership(
  __auth,
  day
);

if (ownership.response) {
  return ownership.response;
}

await prisma.nutritionPlanDay.delete({
  where: {
    id: parsedDayId,
  },
});

return NextResponse.json(
  {
    success: true,
    message: "روز برنامه غذایی حذف شد.",
  },
  {
    status: 200,
  }
);


} catch (error) {
console.error(
"DELETE /api/nutrition-plans/days/[dayId] error:",
error
);


return NextResponse.json(
  {
    error: "خطا در حذف روز برنامه غذایی.",
  },
  {
    status: 500,
  }
);


}
}
