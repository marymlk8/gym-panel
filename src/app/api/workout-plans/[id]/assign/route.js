import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope, coachOwnsPeriod, coachPeriodScope } from "@/lib/auth/coachGuard";
import { checkPlanPayment } from "@/lib/planPayments";
import { coachCanUsePlan } from "@/lib/plans/visibility";
import { loadAssignablePurchase } from "@/lib/planPurchases";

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
        visibility: true,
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

    // مربی فقط با قالب خودش و شاگردهای کلاس‌های خودش کار می‌کند.
    const scope = await resolveCoachScope(__auth.user);
    if (scope.response) return scope.response;
    const ownCoachId = scope.coachId;

    // دامنه‌ی شاگردان: مربی → شاگردهای خودش؛
    // ادمین/منشی + برنامه‌ی خصوصی → فقط شاگردهای مربیِ سازنده‌ی برنامه؛
    // ادمین/منشی + برنامه‌ی عمومی → همه.
    const memberCoachId =
      ownCoachId ?? (template.visibility === "PRIVATE" ? template.coachId : null);

    // برنامه‌ی خودش یا برنامه‌ی عمومی؛ برنامه‌ی خصوصیِ دیگران ممنوع.
    if (ownCoachId && !coachCanUsePlan(template, ownCoachId)) {
      return errorResponse("این برنامه برای شما در دسترس نیست.", 403);
    }

    const members = await prisma.member.findMany({
      // شاگرد کلاس‌های مربی، یا کسی که از او برنامه‌ی مستقل (بدون کلاس) خریده و هنوز اعتبار دارد
      where: memberCoachId
        ? {
            OR: [
              { enrollments: { some: { isActive: true, class: { coachId: memberCoachId } } } },
              {
                tuitionPeriods: {
                  some: {
                    isActive: true,
                    endDate: { gte: new Date() },
                    ...coachPeriodScope(memberCoachId),
                    classId: null,
                  },
                },
              },
            ],
          }
        : undefined,
      orderBy: [
        { firstname: "asc" },
        { lastname: "asc" },
      ],
      select: {
        id: true,
        firstname: true,
        lastname: true,
        nationalCode: !ownCoachId,
        tuitionPeriods: {
          where: {
            isActive: true,
            startDate: { lte: new Date() },
            endDate: { gte: new Date() },
            ...(memberCoachId ? coachPeriodScope(memberCoachId) : {}),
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

    // منبع اختصاص: «خرید مستقل برنامه» (purchaseId) یا «دوره‌ی شهریه‌ی کلاس» (tuitionPeriodId)
    const hasPurchase = body.purchaseId !== undefined && body.purchaseId !== null && body.purchaseId !== "";
    const purchaseId = hasPurchase ? Number(body.purchaseId) : null;
    const tuitionPeriodId = hasPurchase ? null : Number(body.tuitionPeriodId);

    if (!Number.isInteger(memberId) || memberId <= 0) {
      return errorResponse("شاگرد انتخاب‌شده معتبر نیست.");
    }

    if (hasPurchase && (!Number.isInteger(purchaseId) || purchaseId <= 0)) {
      return errorResponse("خرید برنامه انتخاب‌شده معتبر نیست.");
    }

    if (!hasPurchase && (!Number.isInteger(tuitionPeriodId) || tuitionPeriodId <= 0)) {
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
      hasPurchase ? Promise.resolve(null) : prisma.tuitionPeriod.findUnique({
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

    if (!hasPurchase && !tuitionPeriod) {
      return errorResponse("دوره شهریه پیدا نشد.", 404);
    }

    // مربی فقط قالب خودش را به شاگردِ کلاس خودش اختصاص می‌دهد.
    const scope = await resolveCoachScope(__auth.user);
    if (scope.response) return scope.response;

    // خرید مستقل: برنامه باید بابت همین خرید (مربیِ فروشنده) اختصاص یابد؛ دوره‌ی شهریه نقشی ندارد.
    let purchase = null;
    if (hasPurchase) {
      const loaded = await loadAssignablePurchase(prisma, {
        purchaseId,
        memberId,
        type: "WORKOUT_PLAN",
      });
      if (!loaded.ok) return errorResponse(loaded.error, loaded.status);
      purchase = loaded;

      const sellerCoachId = loaded.tuition.coachId;
      if (scope.coachId && sellerCoachId !== scope.coachId) {
        return errorResponse("این خرید متعلق به شاگردان شما نیست.", 403);
      }
      if (!coachCanUsePlan(template, sellerCoachId)) {
        return errorResponse("این برنامه برای مربیِ این خرید در دسترس نیست.", 403);
      }
    } else if (scope.coachId) {
      if (!coachCanUsePlan(template, scope.coachId)) {
        return errorResponse("این برنامه برای شما در دسترس نیست.", 403);
      }
      if (!(await coachOwnsPeriod(scope.coachId, tuitionPeriod.id))) {
        return errorResponse("این شاگرد در کلاس‌های شما نیست.", 403);
      }
    } else if (template.visibility === "PRIVATE" && !purchase) {
      // ادمین/منشی: برنامه‌ی خصوصی فقط به شاگرد مربیِ سازنده‌اش اختصاص می‌یابد.
      if (!(await coachOwnsPeriod(template.coachId, tuitionPeriod.id))) {
        return errorResponse(
          "این برنامه خصوصی است و فقط برای شاگردان مربیِ سازنده‌اش قابل اختصاص است.",
          403
        );
      }
    }

    // قالبِ عمومیِ مربی دیگر: به کلاس مربی سازنده وابسته نیست و
    // برنامه‌ی اختصاص‌یافته به نام مربیِ اختصاص‌دهنده ثبت می‌شود.
    const isForeignTemplate =
      Boolean(purchase) ||
      (Boolean(scope.coachId) && template.coachId !== scope.coachId);
    const effectiveTemplateClassId = isForeignTemplate ? null : template.classId;
    // خرید مستقل: برنامه به نام مربیِ فروشنده (صاحب سهم) ثبت می‌شود.
    const planCoachId = purchase
      ? purchase.tuition.coachId
      : scope.coachId ?? template.coachId;

    const now = new Date();

    if (tuitionPeriod && !tuitionPeriod.isActive) {
      return errorResponse("دوره شهریه انتخاب‌شده فعال نیست.", 409);
    }

    if (
      tuitionPeriod &&
      (tuitionPeriod.startDate > now ||
        tuitionPeriod.endDate < now)
    ) {
      return errorResponse(
        "دوره شهریه انتخاب‌شده در حال حاضر معتبر و فعال نیست.",
        409
      );
    }

    if (tuitionPeriod && tuitionPeriod.memberId !== memberId) {
      return errorResponse(
        "دوره شهریه انتخاب‌شده متعلق به این شاگرد نیست.",
        400
      );
    }

    // دوره‌ی بدون کلاس (خرید مستقل برنامه) به هیچ کلاسی وابسته نیست؛ مطابقت کلاس فقط برای دوره‌ی کلاس‌دار چک می‌شود.
    if (
      effectiveTemplateClassId != null &&
      tuitionPeriod.classId != null &&
      tuitionPeriod.classId !== effectiveTemplateClassId
    ) {
      return errorResponse(
        "قالب برنامه به کلاس دیگری متصل است و با دوره شهریه انتخاب‌شده مطابقت ندارد.",
        409
      );
    }

    // خرید مستقل: یکتایی با tuitionItemId تضمین می‌شود (loadAssignablePurchase هم چک کرده).
    const existing = purchase
      ? null
      : await prisma.memberWorkoutPlan.findUnique({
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

    // هشدار نرم: هزینه‌ی برنامه پرداخت نشده؛ با confirmUnpaid=true می‌شود ادامه داد.
    // خرید مستقل خودش پرداخت‌شده است و نیازی به هشدار نیست.
    if (!purchase && body.confirmUnpaid !== true) {
      const payment = await checkPlanPayment(prisma, {
        tuitionPeriodId,
        planType: "WORKOUT_PLAN",
      });

      if (payment.unpaid) {
        return NextResponse.json(
          {
            error: payment.message,
            code: "PLAN_NOT_PAID",
            planType: "WORKOUT_PLAN",
            price: payment.price,
            requiresConfirmation: true,
          },
          { status: 409 }
        );
      }
    }

    const memberPlan = await prisma.$transaction(async (tx) => {
      const createdPlan = await tx.memberWorkoutPlan.create({
        data: {
          templateId: template.id,
          memberId,
          coachId: planCoachId,
          classId: effectiveTemplateClassId ?? tuitionPeriod?.classId ?? null,
          tuitionPeriodId: purchase ? null : tuitionPeriodId,
          tuitionItemId: purchase ? purchase.item.id : null,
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
