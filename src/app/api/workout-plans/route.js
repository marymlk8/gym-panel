import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  parseVisibility,
  visibleToCoachWhere,
} from "@/lib/plans/visibility";
import { getMemberCoachIds } from "@/lib/plans/memberCoaches";

const MUSCLE_GROUPS = [
  "CHEST",
  "BACK",
  "SHOULDERS",
  "BICEPS",
  "TRICEPS",
  "FOREARMS",
  "ABS",
  "LEGS",
  "GLUTES",
  "CALVES",
  "CARDIO",
  "FULL_BODY",
  "OTHER",
];

const LINK_TYPES = ["SUPERSET", "DROPSET"];

async function getCoachId(user) {
  if (!user?.username) return null;

  const coach = await prisma.coach.findFirst({
    where: {
      user: {
        username: user.username,
      },
    },
    select: {
      id: true,
    },
  });

  return coach?.id ?? null;
}

export async function GET(request) {
  const __auth = await requireAuth([
    "ADMIN",
    "RECEPTION",
    "COACH",
  ]);

  if (__auth.response) return __auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const forAssign =
      searchParams.get("forAssign") === "true";

    const where = {};

    // -----------------------------
    // Coach visibility
    // -----------------------------

    let ownCoachId = null;

    if (__auth.user.role === "COACH") {
      ownCoachId = await getCoachId(__auth.user);

      if (!ownCoachId) {
        return NextResponse.json(
          {
            error: "مربی یافت نشد.",
          },
          { status: 404 }
        );
      }

      Object.assign(
        where,
        visibleToCoachWhere(ownCoachId)
      );
    }

    // -----------------------------
    // فقط برنامه‌های مربی/مربیانِ همین شاگرد (وقتی از صفحه‌ی شاگرد می‌آییم)
    // -----------------------------

    const forMember = searchParams.get("forMember");

    if (forMember) {
      const coachIds = await getMemberCoachIds(forMember);
      where.AND = [{ coachId: { in: coachIds } }];
    }

    // ادمین/منشی: فقط برنامه‌های یک مربی (برای اختصاص برنامه‌ی خریداری‌شده)
    const coachIdParam = Number(searchParams.get("coachId"));
    if (ownCoachId == null && Number.isInteger(coachIdParam) && coachIdParam > 0) {
      where.AND = [...(where.AND || []), { coachId: coachIdParam }];
    }

    // -----------------------------
    // Assign mode
    // -----------------------------

    if (forAssign) {
      // در حالت تخصیص فقط برنامه‌های فعال
      where.isActive = true;
    }

    // -----------------------------
    // Get plans
    // -----------------------------

    const plans =
      await prisma.workoutPlanTemplate.findMany({
        where,

        orderBy: {
          id: "desc",
        },

        include: forAssign
          ? {
              // Payload سبک برای مودال تخصیص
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
              // Payload کامل برای صفحه مدیریت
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
                  exercises: {
                    orderBy: {
                      order: "asc",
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

    // -----------------------------
    // Response
    // -----------------------------

    return NextResponse.json(
      plans.map((plan) => ({
        ...plan,

        isOwner:
          __auth.user.role === "ADMIN"
            ? true
            : __auth.user.role === "COACH"
              ? plan.coachId === ownCoachId
              : false,
      }))
    );
  } catch (error) {
    console.error(
      "GET /api/workout-plans",
      error
    );

    return NextResponse.json(
      {
        error: "خطای سرور",
      },
      { status: 500 }
    );
  }
}
export async function POST(req) {
  const __auth = await requireAuth([
    "ADMIN",
    "RECEPTION",
    "COACH",
  ]);

  if (__auth.response) return __auth.response;

  try {
    const data = await req.json();

    // -----------------------------
    // Basic fields
    // -----------------------------

    const title = String(data.title ?? "").trim();

    const description =
      String(data.description ?? "").trim() || null;

    const goal =
      String(data.goal ?? "").trim() || null;

    const daysPerWeek = Number(data.daysPerWeek);

    const isFree = Boolean(data.isFree);
    const rawPrice = data.price;
    const hasPrice =
      rawPrice !== null &&
      rawPrice !== undefined &&
      String(rawPrice).trim() !== "";

    let price = null;

    if (!isFree && hasPrice) {
      const numericPrice = Number(rawPrice);

      if (
        !Number.isSafeInteger(numericPrice) ||
        numericPrice < 0
      ) {
        return NextResponse.json(
          { error: "قیمت برنامه باید یک مبلغ صحیح و نامنفی باشد." },
          { status: 400 }
        );
      }

      price = numericPrice;
    }

    if (!title) {
      return NextResponse.json(
        {
          error: "نام برنامه الزامی است.",
        },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(daysPerWeek) ||
      daysPerWeek < 1 ||
      daysPerWeek > 7
    ) {
      return NextResponse.json(
        {
          error:
            "تعداد روزهای تمرین در هفته باید بین ۱ تا ۷ باشد.",
        },
        { status: 400 }
      );
    }

    // -----------------------------
    // Visibility (خصوصی / عمومی)
    // -----------------------------

    const visibility = parseVisibility(
      data.visibility,
      "PRIVATE"
    );

    if (!visibility) {
      return NextResponse.json(
        {
          error:
            "سطح دسترسی برنامه باید «خصوصی» یا «عمومی» باشد.",
        },
        { status: 400 }
      );
    }

    // -----------------------------
    // Coach
    // -----------------------------

    let coachId = Number(data.coachId);

    if (__auth.user.role === "COACH") {
      coachId = await getCoachId(__auth.user);

      if (!coachId) {
        return NextResponse.json(
          {
            error:
              "حساب کاربری به پرونده مربی متصل نشده است.",
          },
          { status: 403 }
        );
      }
    }

    if (!Number.isInteger(coachId) || coachId <= 0) {
      return NextResponse.json(
        {
          error: "مربی برنامه مشخص نشده است.",
        },
        { status: 400 }
      );
    }

    const coach = await prisma.coach.findUnique({
      where: {
        id: coachId,
      },
      select: {
        id: true,
      },
    });

    if (!coach) {
      return NextResponse.json(
        {
          error: "مربی موردنظر پیدا نشد.",
        },
        { status: 404 }
      );
    }

    // -----------------------------
    // Days
    // -----------------------------

    if (!Array.isArray(data.days)) {
      return NextResponse.json(
        {
          error: "روزهای برنامه ارسال نشده‌اند.",
        },
        { status: 400 }
      );
    }

    if (data.days.length !== daysPerWeek) {
      return NextResponse.json(
        {
          error: `تعداد روزهای ارسال‌شده باید ${daysPerWeek} روز باشد.`,
        },
        { status: 400 }
      );
    }

    // Validate day numbers

    const dayNumbers = data.days.map((day) =>
      Number(day.dayNumber)
    );

    const validDayNumbers = Array.from(
      { length: daysPerWeek },
      (_, index) => index + 1
    );

    const hasValidDays =
      dayNumbers.length === validDayNumbers.length &&
      dayNumbers.every((number) =>
        validDayNumbers.includes(number)
      ) &&
      new Set(dayNumbers).size === daysPerWeek;

    if (!hasValidDays) {
      return NextResponse.json(
        {
          error:
            "شماره روزهای برنامه باید از ۱ تا تعداد روزهای هفته و بدون تکرار باشد.",
        },
        { status: 400 }
      );
    }

    // -----------------------------
    // Validate exercises
    // -----------------------------

    for (const day of data.days) {
      if (!Array.isArray(day.exercises)) {
        return NextResponse.json(
          {
            error: `تمرین‌های روز ${day.dayNumber} معتبر نیستند.`,
          },
          { status: 400 }
        );
      }

      for (const exercise of day.exercises) {
        const name = String(
          exercise?.name ?? ""
        ).trim();

        const order = Number(exercise?.order);

        if (!name) {
          return NextResponse.json(
            {
              error: `نام یکی از تمرین‌های روز ${day.dayNumber} خالی است.`,
            },
            { status: 400 }
          );
        }

        if (!Number.isInteger(order) || order < 1) {
          return NextResponse.json(
            {
              error: `ترتیب یکی از تمرین‌های روز ${day.dayNumber} معتبر نیست.`,
            },
            { status: 400 }
          );
        }

        // Sets

        if (
          exercise?.sets !== null &&
          exercise?.sets !== undefined &&
          exercise?.sets !== ""
        ) {
          const sets = Number(exercise.sets);

          if (!Number.isInteger(sets) || sets < 1) {
            return NextResponse.json(
              {
                error: `تعداد ست تمرین «${name}» معتبر نیست.`,
              },
              { status: 400 }
            );
          }
        }

        // Reps

        if (
          exercise?.reps !== null &&
          exercise?.reps !== undefined &&
          exercise?.reps !== ""
        ) {
          const reps = Number(exercise.reps);

          if (!Number.isInteger(reps) || reps < 1) {
            return NextResponse.json(
              {
                error: `تعداد تکرار تمرین «${name}» معتبر نیست.`,
              },
              { status: 400 }
            );
          }
        }

        // Load

        if (
          exercise?.load !== null &&
          exercise?.load !== undefined &&
          exercise?.load !== ""
        ) {
          const load = Number(exercise.load);

          if (!Number.isFinite(load) || load < 0) {
            return NextResponse.json(
              {
                error: `وزنه تمرین «${name}» معتبر نیست.`,
              },
              { status: 400 }
            );
          }
        }

        // Rest

        if (
          exercise?.restSeconds !== null &&
          exercise?.restSeconds !== undefined &&
          exercise?.restSeconds !== ""
        ) {
          const restSeconds = Number(
            exercise.restSeconds
          );

          if (
            !Number.isInteger(restSeconds) ||
            restSeconds < 0
          ) {
            return NextResponse.json(
              {
                error: `زمان استراحت تمرین «${name}» معتبر نیست.`,
              },
              { status: 400 }
            );
          }
        }

        // Muscle group

        if (
          exercise?.muscleGroup &&
          !MUSCLE_GROUPS.includes(exercise.muscleGroup)
        ) {
          return NextResponse.json(
            {
              error: `عضله هدف تمرین «${name}» معتبر نیست.`,
            },
            { status: 400 }
          );
        }

        // RPE (۱ تا ۱۰)

        if (
          exercise?.rpe !== null &&
          exercise?.rpe !== undefined &&
          exercise?.rpe !== ""
        ) {
          const rpe = Number(exercise.rpe);

          if (
            !Number.isFinite(rpe) ||
            rpe < 1 ||
            rpe > 10
          ) {
            return NextResponse.json(
              {
                error: `RPE تمرین «${name}» باید بین ۱ تا ۱۰ باشد.`,
              },
              { status: 400 }
            );
          }
        }

        // درصد 1RM (۰ تا ۱۰۰)

        if (
          exercise?.intensityPercent !== null &&
          exercise?.intensityPercent !== undefined &&
          exercise?.intensityPercent !== ""
        ) {
          const intensityPercent = Number(
            exercise.intensityPercent
          );

          if (
            !Number.isFinite(intensityPercent) ||
            intensityPercent < 0 ||
            intensityPercent > 100
          ) {
            return NextResponse.json(
              {
                error: `درصد شدت تمرین «${name}» باید بین ۰ تا ۱۰۰ باشد.`,
              },
              { status: 400 }
            );
          }
        }

        // نوع لینک (سوپرست/دراپ‌ست)

        if (
          exercise?.linkType &&
          !LINK_TYPES.includes(exercise.linkType)
        ) {
          return NextResponse.json(
            {
              error: `نوع لینک تمرین «${name}» معتبر نیست.`,
            },
            { status: 400 }
          );
        }
      }
    }

    // -----------------------------
    // Transaction
    // -----------------------------

    const plan = await prisma.$transaction(
      async (tx) => {
        const createdPlan =
          await tx.workoutPlanTemplate.create({
            data: {
              coachId,
              title,
              description,
              goal,
              daysPerWeek,
              isActive: data.isActive !== false,
              visibility,
              // قیمت را فقط مدیر/منشی تعیین می‌کند؛ مربی همیشه رایگان/بدون قیمت ثبت می‌شود.
              isFree: __auth.user.role === "COACH" ? false : isFree,
              price: __auth.user.role === "COACH" ? null : price,
            },
          });

        // بانک حرکات:
        // برای هر اسم منحصربه‌فرد در این درخواست،
        // یک بار upsert می‌کنیم.

        const exerciseBankCache = new Map();

        async function resolveLibraryExercise(
          name,
          muscleGroup
        ) {
          const key = name.trim().toLowerCase();

          if (exerciseBankCache.has(key)) {
            return exerciseBankCache.get(key);
          }

          const libraryExercise =
            await tx.exercise.upsert({
              where: {
                name: name.trim(),
              },
              update: {},
              create: {
                name: name.trim(),
                muscleGroup:
                  muscleGroup || "OTHER",
                createdById: Number(
                  __auth.user.id
                ),
              },
              select: {
                id: true,
                muscleGroup: true,
              },
            });

          exerciseBankCache.set(
            key,
            libraryExercise
          );

          return libraryExercise;
        }

        for (const day of data.days) {
          const createdDay =
            await tx.workoutPlanDay.create({
              data: {
                templateId: createdPlan.id,
                dayNumber: Number(day.dayNumber),
              },
            });

          for (const exercise of day.exercises) {
            const hasSets =
              exercise?.sets !== null &&
              exercise?.sets !== undefined &&
              exercise?.sets !== "";

            const hasReps =
              exercise?.reps !== null &&
              exercise?.reps !== undefined &&
              exercise?.reps !== "";

            const hasLoad =
              exercise?.load !== null &&
              exercise?.load !== undefined &&
              exercise?.load !== "";

            const hasRest =
              exercise?.restSeconds !== null &&
              exercise?.restSeconds !== undefined &&
              exercise?.restSeconds !== "";

            const hasRpe =
              exercise?.rpe !== null &&
              exercise?.rpe !== undefined &&
              exercise?.rpe !== "";

            const hasIntensity =
              exercise?.intensityPercent !== null &&
              exercise?.intensityPercent !== undefined &&
              exercise?.intensityPercent !== "";

            const exerciseName = String(
              exercise.name ?? ""
            ).trim();

            const muscleGroup =
              MUSCLE_GROUPS.includes(
                exercise?.muscleGroup
              )
                ? exercise.muscleGroup
                : null;

            const libraryExercise =
              await resolveLibraryExercise(
                exerciseName,
                muscleGroup
              );

            await tx.workoutExercise.create({
              data: {
                dayId: createdDay.id,

                name: exerciseName,

                exerciseId: libraryExercise.id,

                muscleGroup:
                  muscleGroup ||
                  libraryExercise.muscleGroup,

                sets: hasSets
                  ? Number(exercise.sets)
                  : null,

                reps: hasReps
                  ? Number(exercise.reps)
                  : null,

                load: hasLoad
                  ? Number(exercise.load)
                  : null,

                restSeconds: hasRest
                  ? Number(exercise.restSeconds)
                  : null,

                rpe: hasRpe
                  ? Number(exercise.rpe)
                  : null,

                intensityPercent: hasIntensity
                  ? Number(
                      exercise.intensityPercent
                    )
                  : null,

                linkGroup:
                  exercise?.linkGroup || null,

                linkType:
                  LINK_TYPES.includes(
                    exercise?.linkType
                  )
                    ? exercise.linkType
                    : null,

                notes:
                  String(
                    exercise.notes ?? ""
                  ).trim() || null,

                order: Number(exercise.order),
              },
            });
          }
        }

        return tx.workoutPlanTemplate.findUnique({
          where: {
            id: createdPlan.id,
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
                exercises: {
                  orderBy: {
                    order: "asc",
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
      "POST /api/workout-plans error:",
      error
    );

    return NextResponse.json(
      {
        error: "خطا در ثبت برنامه تمرینی.",
      },
      {
        status: 500,
      }
    );
  }
}
