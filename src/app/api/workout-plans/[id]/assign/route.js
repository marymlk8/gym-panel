import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const ASSIGN_ROLES = ["ADMIN", "RECEPTION", "COACH"];

function errorResponse(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request, { params }) {
  const __auth = await requireAuth(ASSIGN_ROLES);
  if (__auth.response) return __auth.response;

  try {
    const resolvedParams = await params;
    const templateId = Number(resolvedParams.id);

    if (!Number.isInteger(templateId) || templateId <= 0) {
      return errorResponse("شناسه قالب برنامه معتبر نیست.");
    }

    const template = await prisma.workoutPlanTemplate.findUnique({
      where: { id: templateId },
      select: {
        id: true,
        title: true,
        goal: true,
        daysPerWeek: true,
        isActive: true,
        classId: true,
        coachId: true,
        coach: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
          },
        },
        days: {
          select: {
            id: true,
            dayNumber: true,
            _count: {
              select: { exercises: true },
            },
          },
          orderBy: { dayNumber: "asc" },
        },
      },
    });

    if (!template) {
      return errorResponse("قالب برنامه پیدا نشد.", 404);
    }

    const members = await prisma.member.findMany({
      orderBy: [
        { firstname: "asc" },
        { lastname: "asc" },
      ],
      select: {
        id: true,
        firstname: true,
        lastname: true,
        nationalCode: true,
        tuitionPeriods: {
          where: {
            isActive: true,
            startDate: { lte: new Date() },
            endDate: { gte: new Date() },
          },
          orderBy: { startDate: "desc" },
          select: {
            id: true,
            classId: true,
            startDate: true,
            endDate: true,
            totalSessions: true,
            usedSessions: true,
            isActive: true,
            class: {
              select: {
                id: true,
                title: true,
                type: true,
              },
            },
          },
        },
      },
    });

    const memberOptions = members.map((member) => ({
      id: member.id,
      firstname: member.firstname,
      lastname: member.lastname,
      nationalCode: member.nationalCode,
      tuitionPeriods: member.tuitionPeriods,
    }));

    return NextResponse.json({
      template,
      members: memberOptions,
    });
  } catch (error) {
    console.error("GET /api/workout-plans/[id]/assign error:", error);

    return errorResponse("خطا در دریافت اطلاعات اختصاص برنامه.", 500);
  }
}

export async function POST(request, { params }) {
  const __auth = await requireAuth(ASSIGN_ROLES);
  if (__auth.response) return __auth.response;

  try {
    const resolvedParams = await params;
    const templateId = Number(resolvedParams.id);

    if (!Number.isInteger(templateId) || templateId <= 0) {
      return errorResponse("شناسه قالب برنامه معتبر نیست.");
    }

    const body = await request.json();

    const memberId = Number(body.memberId);
    const tuitionPeriodId = Number(body.tuitionPeriodId);

    if (!Number.isInteger(memberId) || memberId <= 0) {
      return errorResponse("شاگرد انتخاب‌شده معتبر نیست.");
    }

    if (!Number.isInteger(tuitionPeriodId) || tuitionPeriodId <= 0) {
      return errorResponse("دوره شهریه انتخاب‌شده معتبر نیست.");
    }

    const [template, member, tuitionPeriod] = await Promise.all([
      prisma.workoutPlanTemplate.findUnique({
        where: { id: templateId },
        include: {
          days: {
            orderBy: { dayNumber: "asc" },
            include: {
              exercises: {
                orderBy: { order: "asc" },
              },
            },
          },
        },
      }),
      prisma.member.findUnique({
        where: { id: memberId },
        select: {
          id: true,
          firstname: true,
          lastname: true,
        },
      }),
      prisma.tuitionPeriod.findUnique({
        where: { id: tuitionPeriodId },
        select: {
          id: true,
          memberId: true,
          classId: true,
          startDate: true,
          endDate: true,
          totalSessions: true,
          usedSessions: true,
          isActive: true,
          class: {
            select: {
              id: true,
              title: true,
            },
          },
        },
      }),
    ]);

    if (!template) {
      return errorResponse("قالب برنامه پیدا نشد.", 404);
    }

    if (!template.isActive) {
      return errorResponse("این قالب برنامه غیرفعال است.", 409);
    }

    if (!member) {
      return errorResponse("شاگرد پیدا نشد.", 404);
    }

    if (!tuitionPeriod) {
      return errorResponse("دوره شهریه پیدا نشد.", 404);
    }

    const now = new Date();

    if (!tuitionPeriod.isActive) {
      return errorResponse("دوره شهریه انتخاب‌شده فعال نیست.", 409);
    }

    if (
      tuitionPeriod.startDate > now ||
      tuitionPeriod.endDate < now
    ) {
      return errorResponse(
        "دوره شهریه انتخاب‌شده در حال حاضر معتبر و فعال نیست.",
        409
      );
    }

    if (tuitionPeriod.memberId !== memberId) {
      return errorResponse(
        "دوره شهریه انتخاب‌شده متعلق به این شاگرد نیست.",
        400
      );
    }

    if (
      template.classId != null &&
      tuitionPeriod.classId !== template.classId
    ) {
      return errorResponse(
        "قالب برنامه به کلاس دیگری متصل است و با دوره شهریه انتخاب‌شده مطابقت ندارد.",
        409
      );
    }

    const existing = await prisma.memberWorkoutPlan.findUnique({
      where: {
        memberId_tuitionPeriodId: {
          memberId,
          tuitionPeriodId,
        },
      },
      select: {
        id: true,
        title: true,
      },
    });

    if (existing) {
      return errorResponse(
        `برای این شاگرد در این دوره قبلاً یک برنامه تمرینی ثبت شده است: «${existing.title}».`,
        409
      );
    }

    const memberPlan = await prisma.$transaction(async (tx) => {
      const createdPlan = await tx.memberWorkoutPlan.create({
        data: {
          templateId: template.id,
          memberId,
          coachId: template.coachId,
          classId: template.classId ?? tuitionPeriod.classId ?? null,
          tuitionPeriodId,
          title: template.title,
          description: template.description,
          goal: template.goal,
          isActive: true,
        },
      });

      for (const templateDay of template.days) {
        const createdDay = await tx.memberWorkoutDay.create({
          data: {
            memberPlanId: createdPlan.id,
            dayNumber: templateDay.dayNumber,
          },
        });

        if (templateDay.exercises.length > 0) {
          await tx.memberWorkoutExercise.createMany({
            data: templateDay.exercises.map((exercise) => ({
              dayId: createdDay.id,
              order: exercise.order,
              exerciseId: exercise.id,
              libraryExerciseId: exercise.exerciseId,
              name: exercise.name,
              muscleGroup: exercise.muscleGroup,
              sets: exercise.sets,
              reps: exercise.reps,
              load: exercise.load,
              restSeconds: exercise.restSeconds,
              rpe: exercise.rpe,
              intensityPercent: exercise.intensityPercent,
              // linkGroup قالب برای هر شاگرد یکتا نیست (چون آن قالب می‌تواند
              // بین چند شاگرد مشترک باشد)، پس با پیشوند شناسه‌ی برنامه‌ی شاگرد
              // یک شناسه‌ی گروهی مجزا و بدون تداخل می‌سازیم؛ نوع لینک (سوپرست/دراپ‌ست) حفظ می‌شود.
              linkGroup: exercise.linkGroup ? `member-${createdPlan.id}-${exercise.linkGroup}` : null,
              linkType: exercise.linkType,
              notes: exercise.notes,
            })),
          });
        }
      }

      return tx.memberWorkoutPlan.findUnique({
        where: { id: createdPlan.id },
        include: {
          member: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
            },
          },
          coach: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
            },
          },
          tuitionPeriod: {
            select: {
              id: true,
              startDate: true,
              endDate: true,
              totalSessions: true,
              usedSessions: true,
            },
          },
          days: {
            orderBy: { dayNumber: "asc" },
            include: {
              exercises: {
                orderBy: { order: "asc" },
              },
            },
          },
        },
      });
    });

    return NextResponse.json(
      {
        message: "برنامه با موفقیت به شاگرد اختصاص داده شد.",
        memberPlan,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/workout-plans/[id]/assign error:", error);

    if (error?.code === "P2002") {
      return errorResponse(
        "برای این شاگرد و این دوره شهریه قبلاً برنامه ثبت شده است.",
        409
      );
    }

    return errorResponse("خطا در اختصاص برنامه به شاگرد.", 500);
  }
}
