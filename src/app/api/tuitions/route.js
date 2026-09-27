

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { getGroupEnrollmentCutoff } from "@/lib/groupEnrollment";
import { planTuitionPeriod } from "@/lib/tuitionPeriods";

export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const includeDeleted =
      searchParams.get("includeDeleted") === "true";

    const search = (
      searchParams.get("search") || ""
    ).trim();

    const paymentMethod =
      searchParams.get("paymentMethod") || "";

    const memberIdParam =
      searchParams.get("memberId");

    const parsedMemberId = memberIdParam
      ? Number(memberIdParam)
      : null;

    const where = {
      ...(includeDeleted
        ? {}
        : { deletedAt: null }),

      ...(paymentMethod &&
      ["CASH", "ONLINE", "POS"].includes(
        paymentMethod
      )
        ? { paymentMethod }
        : {}),

      ...(Number.isInteger(parsedMemberId) &&
      parsedMemberId > 0
        ? { memberId: parsedMemberId }
        : {}),
    };

    if (search) {
      where.OR = [
        {
          member: {
            firstname: {
              contains: search,
            },
          },
        },
        {
          member: {
            lastname: {
              contains: search,
            },
          },
        },
        {
          member: {
            nationalCode: {
              contains: search,
            },
          },
        },
        {
          coach: {
            firstname: {
              contains: search,
            },
          },
        },
        {
          coach: {
            lastname: {
              contains: search,
            },
          },
        },
        {
          class: {
            title: {
              contains: search,
            },
          },
        },
      ];
    }

    const tuitions =
      await prisma.tuition.findMany({
        where,

        orderBy: {
          paidAt: "desc",
        },

        include: {
          member: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
              nationalCode: true,
            },
          },

          coach: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
            },
          },

          class: {
            select: {
              id: true,
              title: true,
            },
          },

          tuitionPeriods: {
            select: {
              id: true,
              memberId: true,
              classId: true,
              tuitionId: true,
              startDate: true,
              endDate: true,
              totalSessions: true,
              usedSessions: true,
              isActive: true,
            },

            orderBy: {
              startDate: "desc",
            },
          },
        },
      });

    return NextResponse.json(tuitions, {
      status: 200,
    });
  } catch (error) {
    console.error(
      "GET /api/tuitions error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "خطا در دریافت لیست شهریه‌ها",

        details:
          process.env.NODE_ENV ===
          "development"
            ? error.message
            : undefined,
      },
      {
        status: 500,
      }
    );
  }
}


// ==========================================================
// POST — ثبت شهریه
//
// سه حالت (جزئیات در lib/tuitionPeriods.js):
//  ۱) دوره‌ی معلق وجود دارد            → همان دوره فعال می‌شود
//  ۲) دوره‌ی معلق وجود ندارد           → دوره‌ی جدید ساخته می‌شود
//  ۳) دوره‌ی فعال هنوز جلسه دارد (تمدید) → دوره‌ی قبلی بسته می‌شود؛
//     با carryOverRemaining (پیش‌فرض true) جلسات و زمان باقی‌مانده
//     به دوره‌ی جدید منتقل می‌شود.
// ==========================================================
export async function POST(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const data = await request.json();

    const { memberId, classId, paymentMethod, note } = data;

    // پیش‌فرض: جلسات باقی‌مانده به دوره‌ی جدید منتقل شود.
    // فقط با false صریح از بین می‌رود.
    const carryOverRemaining = data.carryOverRemaining !== false;

    const parsedMemberId = Number(memberId);
    if (!Number.isInteger(parsedMemberId) || parsedMemberId <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد معتبر نیست." }, { status: 400 });
    }

    const parsedClassId = Number(classId);
    if (!Number.isInteger(parsedClassId) || parsedClassId <= 0) {
      return NextResponse.json({ error: "شناسه کلاس معتبر نیست." }, { status: 400 });
    }

    const member = await prisma.member.findUnique({ where: { id: parsedMemberId } });
    if (!member) {
      return NextResponse.json({ error: "شاگرد پیدا نشد." }, { status: 404 });
    }

    const selectedClass = await prisma.class.findUnique({
      where: { id: parsedClassId },
      select: {
        id: true,
        title: true,
        type: true,
        coachId: true,
        isActive: true,
        tuitionAmount: true,
        totalSessions: true,
      },
    });

    if (!selectedClass) {
      return NextResponse.json({ error: "کلاس پیدا نشد." }, { status: 404 });
    }

    if (!selectedClass.isActive) {
      return NextResponse.json(
        { error: "این کلاس آرشیو شده و امکان ثبت شهریه جدید برای آن وجود ندارد." },
        { status: 409 }
      );
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        memberId_classId: { memberId: parsedMemberId, classId: parsedClassId },
      },
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "این شاگرد در کلاس انتخاب‌شده ثبت‌نام نشده است." },
        { status: 400 }
      );
    }

    if (enrollment.isActive === false) {
      return NextResponse.json(
        { error: "ثبت‌نام این شاگرد در کلاس غیرفعال است." },
        { status: 409 }
      );
    }

    const amount = Number(selectedClass.tuitionAmount);
    const totalSessions = Number(selectedClass.totalSessions);

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "مبلغ شهریه برای این کلاس تعریف نشده است." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(totalSessions) || totalSessions <= 0) {
      return NextResponse.json(
        { error: "تعداد جلسات برای این کلاس تعریف نشده است." },
        { status: 400 }
      );
    }

    const normalizedPaymentMethod = ["CASH", "ONLINE", "POS"].includes(paymentMethod)
      ? paymentMethod
      : "CASH";

    const paidAt = new Date();

    const result = await prisma.$transaction(
      async (tx) => {
        // ------------------------------------------------------
        // دوره‌های فعال + دوره‌ی معلق این شاگرد در این کلاس
        // ------------------------------------------------------
        const periods = await tx.tuitionPeriod.findMany({
          where: {
            memberId: parsedMemberId,
            classId: parsedClassId,
            OR: [{ isActive: true }, { tuitionId: null }],
          },
          orderBy: { startDate: "desc" },
        });

        // ------------------------------------------------------
        // ثبت‌نام دیرهنگام گروهی (فقط برای «اولین» پرداخت)
        // اگر شاگرد بین شروع جلسه اول و جلسه دوم ثبت‌نام کرده،
        // جلسه‌ی اول برایش غیبت حساب می‌شود.
        // ------------------------------------------------------
        let lateFirstSession = null;

        if (selectedClass.type === "GROUP") {
          const previousTuitions = await tx.tuition.count({
            where: {
              memberId: parsedMemberId,
              classId: parsedClassId,
              deletedAt: null,
            },
          });

          if (previousTuitions === 0 && enrollment.createdAt) {
            const cutoff = await getGroupEnrollmentCutoff(tx, parsedClassId);
            const enrolledAt = new Date(enrollment.createdAt);

            if (
              cutoff.ok &&
              cutoff.firstSession &&
              cutoff.cutoff &&
              enrolledAt >= cutoff.firstSession &&
              enrolledAt < cutoff.cutoff
            ) {
              const existingFirstAttendance = await tx.attendance.findFirst({
                where: {
                  memberId: parsedMemberId,
                  classId: parsedClassId,
                  classScheduleId: cutoff.firstScheduleId,
                  date: cutoff.firstSession,
                },
              });

              if (!existingFirstAttendance) {
                lateFirstSession = {
                  date: cutoff.firstSession,
                  scheduleId: cutoff.firstScheduleId,
                };
              }
            }
          }
        }

        const plan = planTuitionPeriod({
          periods,
          classTotalSessions: totalSessions,
          paidAt,
          carryOverRemaining,
          // تاریخ شروع دوره باید قبل از غیبت جلسه‌ی اول نباشد،
          // وگرنه آن غیبت بیرون از بازه‌ی دوره می‌افتد.
          sessionStart: lateFirstSession ? lateFirstSession.date : null,
        });

        // ------------------------------------------------------
        // ثبت رکورد شهریه
        // ------------------------------------------------------
        const tuition = await tx.tuition.create({
          data: {
            memberId: parsedMemberId,
            classId: parsedClassId,
            coachId: selectedClass.coachId,
            amount,
            paidAt,
            paymentMethod: normalizedPaymentMethod,
            note: typeof note === "string" && note.trim() ? note.trim() : null,
          },
        });

        // ------------------------------------------------------
        // بستن دوره‌های فعال قبلی (قانون: حداکثر یک دوره‌ی فعال)
        // ------------------------------------------------------
        if (plan.deactivateIds.length > 0) {
          await tx.tuitionPeriod.updateMany({
            where: { id: { in: plan.deactivateIds } },
            data: { isActive: false },
          });
        }

        // ------------------------------------------------------
        // فعال‌سازی دوره‌ی معلق، یا ساخت دوره‌ی جدید
        // ------------------------------------------------------
        const periodData = {
          tuitionId: tuition.id,
          startDate: plan.startDate,
          endDate: plan.endDate,
          totalSessions: plan.totalSessions,
          usedSessions: 0,
          isActive: true,
        };

        let tuitionPeriod = plan.pendingPeriodId
          ? await tx.tuitionPeriod.update({
              where: { id: plan.pendingPeriodId },
              data: periodData,
            })
          : await tx.tuitionPeriod.create({
              data: {
                memberId: parsedMemberId,
                classId: parsedClassId,
                ...periodData,
              },
            });

        // ------------------------------------------------------
        // غیبت جلسه‌ی اول برای ثبت‌نام دیرهنگام
        // ------------------------------------------------------
        if (lateFirstSession) {
          await tx.attendance.create({
            data: {
              memberId: parsedMemberId,
              classId: parsedClassId,
              classScheduleId: lateFirstSession.scheduleId,
              tuitionPeriodId: tuitionPeriod.id,
              date: lateFirstSession.date,
              status: "ABSENT",
              note: "غیبت جلسه اول به دلیل ثبت‌نام پس از شروع جلسه اول",
            },
          });

          tuitionPeriod = await tx.tuitionPeriod.update({
            where: { id: tuitionPeriod.id },
            data: {
              usedSessions: 1,
              isActive: 1 < plan.totalSessions,
            },
          });
        }

        return {
          tuition,
          tuitionPeriod,
          renewal: {
            mode: plan.mode,
            carriedSessions: plan.carriedSessions,
            forfeitedSessions: plan.forfeitedSessions,
          },
        };
      },
      { isolationLevel: "Serializable" }
    );

    const message =
      result.renewal.mode === "EARLY_RENEWAL"
        ? result.renewal.carriedSessions > 0
          ? `شهریه تمدید شد و ${result.renewal.carriedSessions} جلسه‌ی باقی‌مانده به دوره‌ی جدید منتقل شد.`
          : "شهریه تمدید شد و دوره‌ی جدید آغاز شد (جلسات باقی‌مانده‌ی دوره قبلی منتقل نشد)."
        : "شهریه با موفقیت ثبت شد.";

    return NextResponse.json(
      { success: true, message, ...result },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/tuitions error:", error);

    // تداخل تراکنش Prisma (Serializable)
    if (error?.code === "P2034") {
      return NextResponse.json(
        { error: "همزمان عملیات دیگری روی دوره شهریه انجام شده است. لطفاً دوباره تلاش کنید." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        error: "خطا در ثبت شهریه",
        details: process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500 }
    );
  }
}
