import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getMemberCoachIds } from "@/lib/plans/memberCoaches";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  parseVisibility,
  visibleToCoachWhere,
} from "@/lib/plans/visibility";
import { parsePlanPrice } from "@/lib/plans/planPrice";
import {
  NUTRITION_DURATIONS,
  NUTRITION_MEALS,
} from "@/lib/nutrition/nutritionPlan";

const ROLES = ["ADMIN", "RECEPTION", "COACH"];

function errorResponse(error, status = 400) {
  return NextResponse.json({ error }, { status });
}

function toOptionalNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) && number >= 0 ? number : null;
}

async function resolveCoach(auth, requestedCoachId) {
  if (auth.session?.user?.role === "COACH") {
    const coach = await prisma.coach.findFirst({
      where: {
        user: {
          username: auth.session.user.username,
        },
      },
      select: {
        id: true,
      },
    });

    if (!coach) return null;

    return coach.id;
  }

  const coachId = Number(requestedCoachId);

  if (!Number.isInteger(coachId) || coachId <= 0) {
    return null;
  }

  const coach = await prisma.coach.findUnique({
    where: {
      id: coachId,
    },
    select: {
      id: true,
    },
  });

  return coach?.id || null;
}

export async function GET(request) {
  const auth = await requireAuth(ROLES);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const search = (searchParams.get("search") || "").trim();
    const active = searchParams.get("active");
    const coachIdParam = searchParams.get("coachId");
    const forAssign = searchParams.get("forAssign") === "true";

    const where = {};
    let ownCoachId = null;

    // در حالت forAssign همیشه فقط برنامه‌های فعال
    if (forAssign || active === "true") {
      where.isActive = true;
    } else if (active === "false") {
      where.isActive = false;
    }

    // محدودیت دسترسی مربی
    if (auth.session?.user?.role === "COACH") {
      ownCoachId = await resolveCoach(auth);

      if (!ownCoachId) {
        return errorResponse(
          "پروفایل مربی برای حساب کاربری شما پیدا نشد.",
          403
        );
      }

      Object.assign(
        where,
        visibleToCoachWhere(ownCoachId)
      );
    } else if (coachIdParam) {
      const coachId = Number(coachIdParam);

      if (Number.isInteger(coachId) && coachId > 0) {
        where.coachId = coachId;
      }
    }

    // فقط برنامه‌های مربی/مربیانِ همین شاگرد (وقتی از صفحه‌ی شاگرد می‌آییم)
    const forMember = searchParams.get("forMember");
    if (forMember) {
      const coachIds = await getMemberCoachIds(forMember);
      where.AND = [{ coachId: { in: coachIds } }];
    }

    if (search) {
      where.title = {
        contains: search,
      };
    }

    const plans = await prisma.nutritionPlanTemplate.findMany({
      where,

      orderBy: [
        { isActive: "desc" },
        { updatedAt: "desc" },
      ],

      include: forAssign
        ? {
            // payload سبک برای مودال تخصیص
            // بدون days / meals / items
            coach: {
              select: {
                id: true,
                firstname: true,
                lastname: true,
              },
            },
            _count: {
              select: {
                memberPlans: true,
              },
            },
          }
        : {
            // payload کامل برای صفحه مدیریت
            coach: {
              select: {
                id: true,
                firstname: true,
                lastname: true,
              },
            },

            days: {
              orderBy: {
                dayNumber: "asc",
              },

              include: {
                meals: {
                  orderBy: {
                    order: "asc",
                  },

                  include: {
                    items: {
                      orderBy: {
                        order: "asc",
                      },

                      include: {
                        food: {
                          select: {
                            id: true,
                            name: true,
                            isActive: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },

            _count: {
              select: {
                memberPlans: true,
              },
            },
          },
    });

    return NextResponse.json(
      plans.map((plan) => ({
        ...plan,

        isOwner:
          auth.session?.user?.role === "COACH"
            ? plan.coachId === ownCoachId
            : true,
      }))
    );
  } catch (error) {
    console.error("GET /api/nutrition-plans", error);

    return errorResponse(
      "خطا در دریافت برنامه‌های غذایی.",
      500
    );
  }
}

export async function POST(request) {
  const auth = await requireAuth(ROLES);

  if (auth.response) return auth.response;

  try {
    const body = await request.json();

    // -----------------------------
    // Basic fields
    // -----------------------------

    const title =
      typeof body.title === "string"
        ? body.title.trim()
        : "";

    const description =
      typeof body.description === "string" &&
      body.description.trim()
        ? body.description.trim()
        : null;

    const duration =
      typeof body.duration === "string"
        ? body.duration.trim()
        : "WEEKLY";

    // -----------------------------
    // Target calories / macros
    // -----------------------------

    const targetCalories =
      toOptionalNumber(body.targetCalories);

    const targetProtein =
      toOptionalNumber(body.targetProtein);

    const targetCarbs =
      toOptionalNumber(body.targetCarbs);

    const targetFat =
      toOptionalNumber(body.targetFat);

    const targetFiber =
      toOptionalNumber(body.targetFiber);

    // -----------------------------
    // Validation
    // -----------------------------

    if (!title) {
      return errorResponse(
        "عنوان برنامه غذایی الزامی است."
      );
    }

    if (title.length > 200) {
      return errorResponse(
        "عنوان برنامه غذایی نباید بیشتر از ۲۰۰ کاراکتر باشد."
      );
    }

    if (
      !NUTRITION_DURATIONS.some(
        (item) => item.value === duration
      )
    ) {
      return errorResponse(
        "مدت برنامه غذایی معتبر نیست."
      );
    }

    // -----------------------------
    // Coach
    // -----------------------------

    const coachId = await resolveCoach(
      auth,
      body.coachId
    );

    if (!coachId) {
      return errorResponse(
        "مربی انتخاب‌شده معتبر نیست.",
        400
      );
    }

    // -----------------------------
    // Visibility
    // -----------------------------

    const visibility = parseVisibility(
      body.visibility,
      "PRIVATE"
    );

    if (!visibility) {
      return errorResponse(
        "سطح دسترسی برنامه باید «خصوصی» یا «عمومی» باشد."
      );
    }

    // -----------------------------
    // Price (فقط مدیر/منشی؛ مربی همیشه بدون قیمت ثبت می‌شود — مثل برنامه‌ی تمرینی)
    // -----------------------------

    const isCoachRole = auth.session?.user?.role === "COACH";
    const parsedPrice = parsePlanPrice(body.isFree, body.price);

    if (parsedPrice.error) {
      return errorResponse(parsedPrice.error);
    }

    // -----------------------------
    // Duration / days
    // -----------------------------

    const dayCount =
      NUTRITION_DURATIONS.find(
        (item) => item.value === duration
      )?.days || 7;

    // -----------------------------
    // Transaction
    // -----------------------------

    const plan = await prisma.$transaction(
      async (tx) => {
        const created =
          await tx.nutritionPlanTemplate.create({
            data: {
              coachId,
              title,
              description,
              duration,
              isActive: true,
              visibility,
              isFree: isCoachRole ? false : parsedPrice.isFree,
              price: isCoachRole ? null : parsedPrice.price,

              targetCalories,
              targetProtein,
              targetCarbs,
              targetFat,
              targetFiber,
            },
          });

        // -----------------------------
        // Create days + meals
        // -----------------------------

        for (
          let dayNumber = 1;
          dayNumber <= dayCount;
          dayNumber += 1
        ) {
          const day =
            await tx.nutritionPlanDay.create({
              data: {
                templateId: created.id,
                dayNumber,
              },
            });

          await tx.nutritionMeal.createMany({
            data: NUTRITION_MEALS.map(
              (meal, index) => ({
                dayId: day.id,

                type:
                  typeof meal === "object" &&
                  meal !== null
                    ? meal.value || meal.type
                    : meal,

                order:
                  typeof meal === "object" &&
                  meal !== null &&
                  meal.order
                    ? meal.order
                    : index + 1,
              })
            ),
          });
        }

        // -----------------------------
        // Return created plan
        // -----------------------------

        return tx.nutritionPlanTemplate.findUnique({
          where: {
            id: created.id,
          },

          include: {
            coach: {
              select: {
                id: true,
                firstname: true,
                lastname: true,
              },
            },

            days: {
              orderBy: {
                dayNumber: "asc",
              },

              include: {
                meals: {
                  orderBy: {
                    order: "asc",
                  },

                  include: {
                    items: {
                      orderBy: {
                        order: "asc",
                      },

                      include: {
                        food: {
                          select: {
                            id: true,
                            name: true,
                            isActive: true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        });
      }
    );

    return NextResponse.json(plan, {
      status: 201,
    });
  } catch (error) {
    console.error(
      "POST /api/nutrition-plans",
      error
    );

    return errorResponse(
      "خطا در ایجاد برنامه غذایی.",
      500
    );
  }
}
