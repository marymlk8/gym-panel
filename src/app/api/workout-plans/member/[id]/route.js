
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope, coachOwnsPeriod, coachPeriodScope } from "@/lib/auth/coachGuard";

const ROLES = ["ADMIN", "RECEPTION", "COACH"];
const LINK_TYPES = ["SUPERSET", "DROPSET"];

function idFromParams(params) {
  const id = Number(params?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function guard() {
  const result = await requireAuth(ROLES);
  return result;
}

async function checkAccess(user, plan) {
  if (user?.role !== "COACH") return null;

  const scope = await resolveCoachScope(user);
  if (scope.response) return scope.response;

  const allowed =
    plan.coachId === scope.coachId ||
    (plan.tuitionPeriodId != null && (await coachOwnsPeriod(scope.coachId, plan.tuitionPeriodId)));

  return allowed
    ? null
    : NextResponse.json({ error: "این برنامه متعلق به شاگردان شما نیست." }, { status: 403 });
}

export async function GET(_request, { params }) {
  try {
    const auth = await guard();
    if (auth?.response) return auth.response;

    const resolvedParams = await params;
    const id = idFromParams(resolvedParams);
    if (!id) return NextResponse.json({ error: "شناسه برنامه نامعتبر است." }, { status: 400 });

    // وزنِ نمایش‌داده‌شده فقط از اندازه‌گیری‌های دوره‌های خودِ مربی می‌آید
    const viewerScope = await resolveCoachScope(auth.user);
    if (viewerScope.response) return viewerScope.response;
    const measurementScope = viewerScope.coachId ? { tuitionPeriod: coachPeriodScope(viewerScope.coachId) } : {};

    const plan = await prisma.memberWorkoutPlan.findUnique({
      where: { id },
      include: {
        member: {
          select: {
            id: true, firstname: true, lastname: true, phone: true,
            initialWeight: true,
            // آخرین وزن ثبت‌شده (برای برآورد انرژی برنامه)
            // مربی فقط وزنِ ثبت‌شده در دوره‌های کلاسِ خودش را می‌بیند
            bodyMeasurements: {
              where: { weight: { not: null }, ...measurementScope },
              orderBy: { createdAt: "desc" },
              take: 1,
              select: { weight: true },
            },
          },
        },
        coach: { select: { id: true, firstname: true, lastname: true } },
        class: { select: { id: true, title: true, type: true } },
        tuitionPeriod: {
          select: { id: true, startDate: true, endDate: true, totalSessions: true, usedSessions: true, isActive: true, classId: true },
        },
        template: { select: { id: true, title: true, coachId: true } },
        days: {
          orderBy: { dayNumber: "asc" },
          include: { exercises: { orderBy: { order: "asc" } } },
        },
      },
    });

    if (!plan) return NextResponse.json({ error: "برنامه اختصاص‌یافته پیدا نشد." }, { status: 404 });

    const denied = await checkAccess(auth.user, plan);
    if (denied) return denied;

    return NextResponse.json(plan);
  } catch (error) {
    console.error("GET /api/workout-plans/member/[id] error:", error);
    return NextResponse.json({ error: "خطا در دریافت برنامه اختصاص‌یافته." }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await guard();
    if (auth?.response) return auth.response;

    const resolvedParams = await params;
    const id = idFromParams(resolvedParams);
    if (!id) return NextResponse.json({ error: "شناسه برنامه نامعتبر است." }, { status: 400 });

    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : undefined;
    const description = body.description === undefined ? undefined : (typeof body.description === "string" && body.description.trim() ? body.description.trim() : null);
    const goal = body.goal === undefined ? undefined : (typeof body.goal === "string" && body.goal.trim() ? body.goal.trim() : null);
    const isActive = body.isActive === undefined ? undefined : Boolean(body.isActive);
    const days = Array.isArray(body.days) ? body.days : null;

    const existing = await prisma.memberWorkoutPlan.findUnique({
      where: { id },
      select: { id: true, title: true, description: true, goal: true, isActive: true, coachId: true, tuitionPeriodId: true },
    });
    if (!existing) return NextResponse.json({ error: "برنامه اختصاص‌یافته پیدا نشد." }, { status: 404 });

    const denied = await checkAccess(auth.user, existing);
    if (denied) return denied;

    if (title !== undefined && !title) {
      return NextResponse.json({ error: "نام برنامه نمی‌تواند خالی باشد." }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.memberWorkoutPlan.update({
        where: { id },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(goal !== undefined ? { goal } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
        },
      });

      if (days) {
        for (const day of days) {
          const dayNumber = Number(day.dayNumber);
          if (!Number.isInteger(dayNumber) || dayNumber <= 0) {
            throw new Error("شماره روز برنامه نامعتبر است.");
          }
          if (!Array.isArray(day.exercises)) {
            throw new Error(`تمرین‌های روز ${dayNumber} نامعتبر است.`);
          }

          const memberDay = await tx.memberWorkoutDay.upsert({
            where: { memberPlanId_dayNumber: { memberPlanId: id, dayNumber } },
            update: {},
            create: { memberPlanId: id, dayNumber },
          });

          await tx.memberWorkoutExercise.deleteMany({ where: { dayId: memberDay.id } });

          const exercises = day.exercises
            .map((exercise, index) => ({
              name: typeof exercise.name === "string" ? exercise.name.trim() : "",
              muscleGroup: typeof exercise.muscleGroup === "string" && exercise.muscleGroup.trim() ? exercise.muscleGroup.trim() : null,
              sets: exercise.sets === "" || exercise.sets == null ? null : Number(exercise.sets),
              reps: exercise.reps === "" || exercise.reps == null ? null : Number(exercise.reps),
              load: exercise.load === "" || exercise.load == null ? null : Number(exercise.load),
              restSeconds: exercise.restSeconds === "" || exercise.restSeconds == null ? null : Number(exercise.restSeconds),
              rpe: exercise.rpe === "" || exercise.rpe == null ? null : Number(exercise.rpe),
              intensityPercent: exercise.intensityPercent === "" || exercise.intensityPercent == null ? null : Number(exercise.intensityPercent),
              linkGroup: typeof exercise.linkGroup === "string" && exercise.linkGroup ? exercise.linkGroup : null,
              linkType: LINK_TYPES.includes(exercise.linkType) ? exercise.linkType : null,
              notes: typeof exercise.notes === "string" && exercise.notes.trim() ? exercise.notes.trim() : null,
              order: index + 1,
              exerciseId: Number.isInteger(Number(exercise.exerciseId)) && Number(exercise.exerciseId) > 0 ? Number(exercise.exerciseId) : null,
              libraryExerciseId: Number.isInteger(Number(exercise.libraryExerciseId)) && Number(exercise.libraryExerciseId) > 0 ? Number(exercise.libraryExerciseId) : null,
            }))
            .filter((exercise) => exercise.name);

          // هر تمرین بدون گروه لینک معتبر (کمتر از ۲ عضو) را از حالت لینک خارج می‌کنیم
          const groupCounts = {};
          exercises.forEach((exercise) => {
            if (exercise.linkGroup) groupCounts[exercise.linkGroup] = (groupCounts[exercise.linkGroup] || 0) + 1;
          });
          exercises.forEach((exercise) => {
            if (exercise.linkGroup && groupCounts[exercise.linkGroup] < 2) {
              exercise.linkGroup = null;
              exercise.linkType = null;
            }
          });

          if (exercises.length) {
            await tx.memberWorkoutExercise.createMany({ data: exercises.map((exercise) => ({ ...exercise, dayId: memberDay.id })) });
          }
        }
      }

      return tx.memberWorkoutPlan.findUnique({
        where: { id },
        include: {
          member: { select: { id: true, firstname: true, lastname: true } },
          coach: { select: { id: true, firstname: true, lastname: true } },
          class: { select: { id: true, title: true, type: true } },
          tuitionPeriod: { select: { id: true, startDate: true, endDate: true, totalSessions: true, usedSessions: true, isActive: true } },
          template: { select: { id: true, title: true } },
          days: { orderBy: { dayNumber: "asc" }, include: { exercises: { orderBy: { order: "asc" } } } },
        },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("PATCH /api/workout-plans/member/[id] error:", error);
    return NextResponse.json({ error: error.message || "خطا در ذخیره برنامه اختصاص‌یافته." }, { status: 500 });
  }
}
