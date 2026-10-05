
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { parseVisibility, coachCanUsePlan } from "@/lib/plans/visibility";

const MUSCLE_GROUPS = [
  "CHEST", "BACK", "SHOULDERS", "BICEPS", "TRICEPS", "FOREARMS",
  "ABS", "LEGS", "GLUTES", "CALVES", "CARDIO", "FULL_BODY", "OTHER",
];
const LINK_TYPES = ["SUPERSET", "DROPSET"];

async function getCoachIdForUser(user) {
  if (user.role !== "COACH") {
    return null;
  }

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

/**
 * ارجاع تمرین‌های برنامه‌ی شاگردان (exerciseId) به تمرین‌های قالب را خالی می‌کند.
 * خود برنامه‌ی شاگرد (روزها/تمرین‌ها) کپی مستقل است و دست نمی‌خورد.
 */
async function detachMemberPlansFromTemplateExercises(tx, templateId) {
  const days = await tx.workoutPlanDay.findMany({
    where: { templateId },
    select: { id: true },
  });
  if (days.length === 0) return;

  const exercises = await tx.workoutExercise.findMany({
    where: { dayId: { in: days.map((d) => d.id) } },
    select: { id: true },
  });
  if (exercises.length === 0) return;

  await tx.memberWorkoutExercise.updateMany({
    where: { exerciseId: { in: exercises.map((e) => e.id) } },
    data: { exerciseId: null },
  });
}

async function getPlan(id) {
  return prisma.workoutPlanTemplate.findUnique({
    where: { id },
    select: {
      id: true,
      coachId: true,
      title: true,
      description: true,
      goal: true,
      daysPerWeek: true,
      isActive: true,
      visibility: true,
      _count: {
        select: {
          memberPlans: true,
        },
      },
    },
  });
}

/*
 * GET
 * دریافت جزئیات برنامه
 */
export async function GET(_req, { params }) {
  const __auth = await requireAuth([
    "ADMIN",
    "RECEPTION",
    "COACH",
  ]);

  if (__auth.response) {
    return __auth.response;
  }

  try {
    const id = Number((await params).id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه برنامه معتبر نیست." },
        { status: 400 }
      );
    }

    const plan = await prisma.workoutPlanTemplate.findUnique({
      where: { id },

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

              select: {
                id: true,
                dayId: true,
                name: true,
                muscleGroup: true,
                sets: true,
                reps: true,
                load: true,
                restSeconds: true,
                notes: true,
                order: true,
                exerciseId: true,
                rpe: true,
                intensityPercent: true,
                linkGroup: true,
                linkType: true,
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

    if (!plan) {
      return NextResponse.json(
        { error: "برنامه پیدا نشد." },
        { status: 404 }
      );
    }

    if (__auth.user.role === "COACH") {
      const coachId = await getCoachIdForUser(__auth.user);

      // صاحب برنامه یا برنامه‌ی عمومی؛ برنامه‌ی خصوصیِ دیگران ممنوع.
      if (!coachCanUsePlan(plan, coachId)) {
        return NextResponse.json(
          { error: "شما به این برنامه دسترسی ندارید." },
          { status: 403 }
        );
      }

      return NextResponse.json({
        ...plan,
        isOwner: plan.coachId === coachId,
      });
    }

    return NextResponse.json({ ...plan, isOwner: true });
  } catch (error) {
    console.error(
      "GET /api/workout-plans/[id] error:",
      error
    );

    return NextResponse.json(
      { error: "خطا در دریافت برنامه تمرینی." },
      { status: 500 }
    );
  }
}

/*
 * PATCH
 *
 * دو حالت دارد:
 *
 * 1. فقط isActive ارسال شود:
 *    فعال / غیرفعال کردن برنامه
 *
 * 2. اطلاعات کامل برنامه ارسال شود:
 *    ویرایش کامل برنامه
 *
 * در هر دو حالت، اگر برنامه به شاگرد اختصاص داده شده باشد،
 * عملیات ممنوع است.
 */
export async function PATCH(req, { params }) {
  const __auth = await requireAuth([
    "ADMIN",
    "RECEPTION",
    "COACH",
  ]);

  if (__auth.response) {
    return __auth.response;
  }

  try {
    const id = Number((await params).id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه برنامه معتبر نیست." },
        { status: 400 }
      );
    }

    const body = await req.json();

    const existingPlan = await getPlan(id);

    if (!existingPlan) {
      return NextResponse.json(
        { error: "برنامه پیدا نشد." },
        { status: 404 }
      );
    }

    /*
     * مربی فقط برنامه‌های خودش را می‌تواند تغییر دهد.
     */
    if (__auth.user.role === "COACH") {
      const coachId = await getCoachIdForUser(__auth.user);

      if (!coachId || coachId !== existingPlan.coachId) {
        return NextResponse.json(
          { error: "شما اجازه تغییر این برنامه را ندارید." },
          { status: 403 }
        );
      }
    }

    /*
     * تغییر سطح دسترسی (خصوصی/عمومی):
     * چون شاگردان از روی «کپی» برنامه کار می‌کنند، حتی بعد از اختصاص هم
     * تغییر آن مشکلی ایجاد نمی‌کند؛ پس قفلِ برنامه‌ی اختصاص‌داده‌شده شامل آن نمی‌شود.
     */
    const onlyVisibilityChange =
      body.visibility !== undefined &&
      body.title === undefined &&
      body.days === undefined &&
      body.isActive === undefined;

    if (onlyVisibilityChange) {
      const visibility = parseVisibility(body.visibility);

      if (!visibility) {
        return NextResponse.json(
          { error: "سطح دسترسی باید «خصوصی» یا «عمومی» باشد." },
          { status: 400 }
        );
      }

      const updated = await prisma.workoutPlanTemplate.update({
        where: { id },
        data: { visibility },
        select: { id: true, visibility: true },
      });

      return NextResponse.json(updated);
    }

    /*
     * قالب برنامه حتی بعد از اختصاص به شاگرد قابل ویرایش/غیرفعال‌سازی است.
     * هنگام اختصاص، از قالب «کپی مستقل» برای شاگرد ساخته می‌شود؛ پس تغییر
     * قالب هیچ اثری روی برنامه‌ی شاگردان قبلی ندارد.
     */

    /*
     * حالت اول:
     * فقط تغییر وضعیت فعال/غیرفعال
     */
    const onlyStatusChange =
      typeof body.isActive === "boolean" &&
      body.title === undefined &&
      body.days === undefined;

    if (onlyStatusChange) {
      const updatedPlan =
        await prisma.workoutPlanTemplate.update({
          where: { id },

          data: {
            isActive: body.isActive,
          },

          select: {
            id: true,
            isActive: true,
          },
        });

      return NextResponse.json(updatedPlan);
    }

    /*
     * حالت دوم:
     * ویرایش کامل برنامه
     */

    const title = String(body.title ?? "").trim();
    const goal = String(body.goal ?? "").trim();
    const description = String(
      body.description ?? ""
    ).trim();

    const coachId = Number(body.coachId);
    const daysPerWeek = Number(body.daysPerWeek);

    const isFree = Boolean(body.isFree);
    const rawPrice = body.price;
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

    const editVisibility = parseVisibility(body.visibility);

    if (body.visibility !== undefined && !editVisibility) {
      return NextResponse.json(
        { error: "سطح دسترسی باید «خصوصی» یا «عمومی» باشد." },
        { status: 400 }
      );
    }

    if (!title) {
      return NextResponse.json(
        { error: "نام برنامه الزامی است." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(coachId) ||
      coachId <= 0
    ) {
      return NextResponse.json(
        { error: "مربی انتخاب‌شده معتبر نیست." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(daysPerWeek) ||
      daysPerWeek < 1 ||
      daysPerWeek > 7
    ) {
      return NextResponse.json(
        { error: "تعداد روزهای تمرین باید بین ۱ تا ۷ باشد." },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.days)) {
      return NextResponse.json(
        { error: "روزهای تمرینی معتبر نیستند." },
        { status: 400 }
      );
    }

    if (body.days.length !== daysPerWeek) {
      return NextResponse.json(
        {
          error:
            "تعداد روزهای ارسالی با تعداد روزهای برنامه یکسان نیست.",
        },
        { status: 400 }
      );
    }

    /*
     * بررسی مربی
     */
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
        { error: "مربی انتخاب‌شده پیدا نشد." },
        { status: 400 }
      );
    }

    /*
     * اعتبارسنجی روزها و تمرین‌ها
     */
    const normalizedDays = [];

    for (let dayIndex = 0; dayIndex < body.days.length; dayIndex++) {
      const day = body.days[dayIndex];

      const dayNumber = Number(day.dayNumber);

      if (
        !Number.isInteger(dayNumber) ||
        dayNumber < 1
      ) {
        return NextResponse.json(
          {
            error: `روز ${dayIndex + 1} معتبر نیست.`,
          },
          { status: 400 }
        );
      }

      if (!Array.isArray(day.exercises)) {
        return NextResponse.json(
          {
            error: `تمرین‌های روز ${dayNumber} معتبر نیستند.`,
          },
          { status: 400 }
        );
      }

      const exercises = [];

      for (
        let exerciseIndex = 0;
        exerciseIndex < day.exercises.length;
        exerciseIndex++
      ) {
        const exercise = day.exercises[exerciseIndex];

        const name = String(
          exercise.name ?? ""
        ).trim();

        if (!name) {
          return NextResponse.json(
            {
              error: `نام تمرین شماره ${
                exerciseIndex + 1
              } در روز ${dayNumber} الزامی است.`,
            },
            { status: 400 }
          );
        }

        const hasSets =
          exercise.sets !== null &&
          exercise.sets !== undefined &&
          exercise.sets !== "";

        const hasReps =
          exercise.reps !== null &&
          exercise.reps !== undefined &&
          exercise.reps !== "";

        const hasLoad =
          exercise.load !== null &&
          exercise.load !== undefined &&
          exercise.load !== "";

        const hasRest =
          exercise.restSeconds !== null &&
          exercise.restSeconds !== undefined &&
          exercise.restSeconds !== "";

        const sets = hasSets
          ? Number(exercise.sets)
          : null;

        const reps = hasReps
          ? Number(exercise.reps)
          : null;

        const load = hasLoad
          ? Number(exercise.load)
          : null;

        const restSeconds = hasRest
          ? Number(exercise.restSeconds)
          : null;

        if (
          sets !== null &&
          (!Number.isInteger(sets) || sets < 1)
        ) {
          return NextResponse.json(
            {
              error: `تعداد ست تمرین «${name}» معتبر نیست.`,
            },
            { status: 400 }
          );
        }

        if (
          reps !== null &&
          (!Number.isInteger(reps) || reps < 1)
        ) {
          return NextResponse.json(
            {
              error: `تعداد تکرار تمرین «${name}» معتبر نیست.`,
            },
            { status: 400 }
          );
        }

        if (
          load !== null &&
          (!Number.isFinite(load) || load < 0)
        ) {
          return NextResponse.json(
            {
              error: `وزنه تمرین «${name}» معتبر نیست.`,
            },
            { status: 400 }
          );
        }

        if (
          restSeconds !== null &&
          (!Number.isInteger(restSeconds) ||
            restSeconds < 0)
        ) {
          return NextResponse.json(
            {
              error: `زمان استراحت تمرین «${name}» معتبر نیست.`,
            },
            { status: 400 }
          );
        }

        if (exercise?.muscleGroup && !MUSCLE_GROUPS.includes(exercise.muscleGroup)) {
          return NextResponse.json(
            { error: `عضله هدف تمرین «${name}» معتبر نیست.` },
            { status: 400 }
          );
        }

        if (
          exercise?.rpe !== null && exercise?.rpe !== undefined && exercise?.rpe !== "" &&
          (!Number.isFinite(Number(exercise.rpe)) || Number(exercise.rpe) < 1 || Number(exercise.rpe) > 10)
        ) {
          return NextResponse.json(
            { error: `RPE تمرین «${name}» باید بین ۱ تا ۱۰ باشد.` },
            { status: 400 }
          );
        }

        if (
          exercise?.intensityPercent !== null && exercise?.intensityPercent !== undefined && exercise?.intensityPercent !== "" &&
          (!Number.isFinite(Number(exercise.intensityPercent)) || Number(exercise.intensityPercent) < 0 || Number(exercise.intensityPercent) > 100)
        ) {
          return NextResponse.json(
            { error: `درصد شدت تمرین «${name}» باید بین ۰ تا ۱۰۰ باشد.` },
            { status: 400 }
          );
        }

        if (exercise?.linkType && !LINK_TYPES.includes(exercise.linkType)) {
          return NextResponse.json(
            { error: `نوع لینک تمرین «${name}» معتبر نیست.` },
            { status: 400 }
          );
        }

        exercises.push({
          name,
          muscleGroup: MUSCLE_GROUPS.includes(exercise?.muscleGroup) ? exercise.muscleGroup : null,
          sets,
          reps,
          load,
          restSeconds,
          rpe: exercise?.rpe !== null && exercise?.rpe !== undefined && exercise?.rpe !== "" ? Number(exercise.rpe) : null,
          intensityPercent: exercise?.intensityPercent !== null && exercise?.intensityPercent !== undefined && exercise?.intensityPercent !== "" ? Number(exercise.intensityPercent) : null,
          linkGroup: exercise?.linkGroup || null,
          linkType: LINK_TYPES.includes(exercise?.linkType) ? exercise.linkType : null,
          notes:
            String(exercise.notes ?? "").trim() || null,
          order: exerciseIndex + 1,
        });
      }

      if (exercises.length === 0) {
        return NextResponse.json(
          {
            error: `روز ${dayNumber} باید حداقل یک تمرین داشته باشد.`,
          },
          { status: 400 }
        );
      }

      normalizedDays.push({
        dayNumber,
        exercises,
      });
    }

    /*
     * به‌روزرسانی اتمیک:
     *
     * ابتدا اطلاعات اصلی برنامه تغییر می‌کند.
     * سپس روزها و تمرین‌های قبلی حذف و
     * نسخه جدید ساخته می‌شود.
     *
     * چون برنامه هنوز به هیچ شاگردی اختصاص داده نشده،
     * این کار امن است.
     */
    const updatedPlan = await prisma.$transaction(
      async (tx) => {
        await tx.workoutPlanTemplate.update({
          where: { id },

          data: {
            title,
            goal: goal || null,
            description: description || null,
            coachId,
            daysPerWeek,
            // مربی نمی‌تواند قیمت را تغییر دهد؛ مقدار فعلی دست‌نخورده می‌ماند.
            ...(__auth.user.role === "COACH" ? {} : { isFree, price }),
            ...(editVisibility ? { visibility: editVisibility } : {}),
          },
        });

        // برنامه‌ی شاگردان کپی مستقل است؛ فقط ارجاع به تمرین‌های قالب را قبل از
        // بازسازی روزها خالی می‌کنیم تا برنامه‌ی شاگردان دست‌نخورده بماند.
        await detachMemberPlansFromTemplateExercises(tx, id);

        await tx.workoutPlanDay.deleteMany({
          where: {
            templateId: id,
          },
        });

        const exerciseBankCache = new Map();

        async function resolveLibraryExercise(name, muscleGroup) {
          const key = name.trim().toLowerCase();
          if (exerciseBankCache.has(key)) {
            return exerciseBankCache.get(key);
          }

          const libraryExercise = await tx.exercise.upsert({
            where: { name: name.trim() },
            update: {},
            create: {
              name: name.trim(),
              muscleGroup: muscleGroup || "OTHER",
              createdById: Number(__auth.user.id),
            },
            select: { id: true, muscleGroup: true },
          });

          exerciseBankCache.set(key, libraryExercise);
          return libraryExercise;
        }

        for (const day of normalizedDays) {
          const createdDay =
            await tx.workoutPlanDay.create({
              data: {
                templateId: id,
                dayNumber: day.dayNumber,
              },
            });

          for (const exercise of day.exercises) {
            const libraryExercise = await resolveLibraryExercise(
              exercise.name,
              exercise.muscleGroup
            );

            await tx.workoutExercise.create({
              data: {
                dayId: createdDay.id,
                name: exercise.name,
                exerciseId: libraryExercise.id,
                muscleGroup: exercise.muscleGroup || libraryExercise.muscleGroup,
                sets: exercise.sets,
                reps: exercise.reps,
                load: exercise.load,
                restSeconds: exercise.restSeconds,
                rpe: exercise.rpe,
                intensityPercent: exercise.intensityPercent,
                linkGroup: exercise.linkGroup,
                linkType: exercise.linkType,
                notes: exercise.notes,
                order: exercise.order,
              },
            });
          }
        }

        return tx.workoutPlanTemplate.findUnique({
          where: { id },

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

            _count: {
              select: {
                memberPlans: true,
              },
            },
          },
        });
      }
    );

    return NextResponse.json(updatedPlan);
  } catch (error) {
    console.error(
      "PATCH /api/workout-plans/[id] error:",
      error
    );

    return NextResponse.json(
      { error: "خطا در ویرایش برنامه تمرینی." },
      { status: 500 }
    );
  }
}

/*
 * DELETE
 */
export async function DELETE(_req, { params }) {
  const __auth = await requireAuth([
    "ADMIN",
    "RECEPTION",
    "COACH",
  ]);

  if (__auth.response) {
    return __auth.response;
  }

  try {
    const id = Number((await params).id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه برنامه معتبر نیست." },
        { status: 400 }
      );
    }

    const plan = await getPlan(id);

    if (!plan) {
      return NextResponse.json(
        { error: "برنامه پیدا نشد." },
        { status: 404 }
      );
    }

    if (__auth.user.role === "COACH") {
      const coachId = await getCoachIdForUser(__auth.user);

      if (!coachId || coachId !== plan.coachId) {
        return NextResponse.json(
          { error: "شما اجازه حذف این برنامه را ندارید." },
          { status: 403 }
        );
      }
    }

    // حذف قالب: برنامه‌ی شاگردان (کپی مستقل) باقی می‌ماند و فقط ارتباطش با قالب قطع می‌شود.
    await prisma.$transaction(async (tx) => {
      await detachMemberPlansFromTemplateExercises(tx, id);

      await tx.memberWorkoutPlan.updateMany({
        where: { templateId: id },
        data: { templateId: null },
      });

      await tx.workoutPlanTemplate.delete({
        where: { id },
      });
    });

    return NextResponse.json({
      success: true,
      message: "برنامه با موفقیت حذف شد.",
    });
  } catch (error) {
    console.error(
      "DELETE /api/workout-plans/[id] error:",
      error
    );

    // اگر templateId در MemberWorkoutPlan اختیاری نباشد، Prisma مقدار null را رد می‌کند.
    if (error?.name === "PrismaClientValidationError") {
      return NextResponse.json(
        {
          error:
            "حذف قالبِ اختصاص‌یافته نیاز به تغییر schema دارد: templateId در MemberWorkoutPlan باید اختیاری (Int?) باشد.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "خطا در حذف برنامه تمرینی." },
      { status: 500 }
    );
  }
}
