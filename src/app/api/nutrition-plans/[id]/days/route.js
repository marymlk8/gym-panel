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

async function getTemplate(templateId) {
return prisma.nutritionPlanTemplate.findUnique({
where: {
id: templateId,
},
select: {
id: true,
coachId: true,
title: true,
duration: true,
isActive: true,
},
});
}

async function checkOwnership(auth, template) {
if (!template) {
return {
response: NextResponse.json(
{
error: "برنامه غذایی پیدا نشد.",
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

if (Number(template.coachId) !== Number(coachId)) {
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
دریافت تمام روزهای یک برنامه
============================================================ */

export async function GET(request, { params }) {
const __auth = await requireAuth(["ADMIN", "COACH"]);

if (__auth.response) {
return __auth.response;
}

try {
const { id } = await params;
const templateId = Number(id);


if (!Number.isInteger(templateId) || templateId <= 0) {
  return NextResponse.json(
    {
      error: "شناسه برنامه غذایی معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const template = await getTemplate(templateId);

const ownership = await checkOwnership(
  __auth,
  template
);

if (ownership.response) {
  return ownership.response;
}

const days = await prisma.nutritionPlanDay.findMany({
  where: {
    templateId,
  },
  orderBy: {
    dayNumber: "asc",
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

return NextResponse.json(days, {
  status: 200,
});


} catch (error) {
console.error(
"GET /api/nutrition-plans/[id]/days error:",
error
);


return NextResponse.json(
  {
    error: "خطا در دریافت روزهای برنامه غذایی.",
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
ایجاد یک روز جدید
============================================================ */

export async function POST(request, { params }) {
const __auth = await requireAuth(["ADMIN", "COACH"]);

if (__auth.response) {
return __auth.response;
}

try {
const { id } = await params;
const templateId = Number(id);


if (!Number.isInteger(templateId) || templateId <= 0) {
  return NextResponse.json(
    {
      error: "شناسه برنامه غذایی معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

const template = await getTemplate(templateId);

const ownership = await checkOwnership(
  __auth,
  template
);

if (ownership.response) {
  return ownership.response;
}

const body = await request.json();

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
  DURATION_LIMITS[template.duration];

if (!maxDays) {
  return NextResponse.json(
    {
      error: "مدت برنامه غذایی معتبر نیست.",
    },
    {
      status: 400,
    }
  );
}

if (dayNumber > maxDays) {
  return NextResponse.json(
    {
      error:
        template.duration === "WEEKLY"
          ? "برنامه هفتگی فقط می‌تواند ۷ روز داشته باشد."
          : "برنامه ۳۰ روزه فقط می‌تواند ۳۰ روز داشته باشد.",
    },
    {
      status: 400,
    }
  );
}

/*
  به دلیل @@unique([templateId, dayNumber])
  Prisma خودش جلوی ثبت تکراری را می‌گیرد،
  اما قبل از create پیام فارسی مناسب می‌دهیم.
*/

const existingDay =
  await prisma.nutritionPlanDay.findUnique({
    where: {
      templateId_dayNumber: {
        templateId,
        dayNumber,
      },
    },
    select: {
      id: true,
    },
  });

if (existingDay) {
  return NextResponse.json(
    {
      error: `روز ${dayNumber} قبلاً برای این برنامه ثبت شده است.`,
    },
    {
      status: 409,
    }
  );
}

const day = await prisma.nutritionPlanDay.create({
  data: {
    templateId,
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

return NextResponse.json(day, {
  status: 201,
});


} catch (error) {
console.error(
"POST /api/nutrition-plans/[id]/days error:",
error
);


/*
  اگر همزمان دو درخواست برای یک روز ارسال شوند،
  Unique Constraint ممکن است یکی را رد کند.
*/
if (error?.code === "P2002") {
  return NextResponse.json(
    {
      error: "این روز قبلاً برای برنامه ثبت شده است.",
    },
    {
      status: 409,
    }
  );
}

return NextResponse.json(
  {
    error: "خطا در ایجاد روز برنامه غذایی.",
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
