import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authGuard";
import { getGroupEnrollmentCutoff } from "@/lib/groupEnrollment";

// ==========================================
// POST
// ثبت شاگرد در کلاس
//
// اگر Enrollment قبلی وجود داشته باشد:
// - isActive = true  → ثبت‌نام تکراری
// - isActive = false → فعال‌سازی مجدد همان Enrollment
// ==========================================
export async function POST(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const body = await request.json();

    const memberId = Number(body.memberId);
    const classId = Number(body.classId);

    if (
      !Number.isInteger(memberId) ||
      !Number.isInteger(classId)
    ) {
      return NextResponse.json(
        {
          error:
            "شناسه شاگرد و کلاس الزامی و باید عدد باشند",
        },
        { status: 400 }
      );
    }

    // ==========================================
    // بررسی وجود شاگرد
    // ==========================================
    const member = await prisma.member.findUnique({
      where: {
        id: memberId,
      },
    });

    if (!member) {
      return NextResponse.json(
        { error: "شاگرد یافت نشد" },
        { status: 404 }
      );
    }

    // ==========================================
    // بررسی وجود کلاس
    // ==========================================
    const targetClass = await prisma.class.findUnique({
      where: {
        id: classId,
      },
    });

    if (!targetClass) {
      return NextResponse.json(
        { error: "کلاس یافت نشد" },
        { status: 404 }
      );
    }

    // ==========================================================
    // قانون ثبت‌نام کلاس گروهی
    // از شروع جلسه دوم به بعد ثبت‌نام ممنوع است.
    // کلاس خصوصی از این قانون مستثنی است.
    // ==========================================================
    const enrollmentCutoff = await getGroupEnrollmentCutoff(
      prisma,
      classId
    );

    if (!enrollmentCutoff.ok) {
      if (enrollmentCutoff.reason === "GROUP_SCHEDULE_NOT_READY") {
        return NextResponse.json(
          { error: "برنامه کلاس گروهی یا تاریخ شروع کلاس کامل نشده است." },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { error: "اطلاعات کلاس برای ثبت‌نام آماده نیست." },
        { status: 409 }
      );
    }

    if (enrollmentCutoff.cutoff && new Date() >= enrollmentCutoff.cutoff) {
      return NextResponse.json(
        {
          error: "از شروع جلسه دوم، امکان ثبت‌نام شاگردی جدید در این کلاس گروهی وجود ندارد.",
          reason: "ENROLLMENT_CLOSED",
        },
        { status: 409 }
      );
    }

    // ==========================================
    // پیدا کردن Enrollment قبلی
    // ==========================================
    const existingEnrollment =
      await prisma.enrollment.findUnique({
        where: {
          memberId_classId: {
            memberId,
            classId,
          },
        },
      });

    // ==========================================
    // Enrollment فعال از قبل وجود دارد
    // ==========================================
    if (existingEnrollment?.isActive) {
      return NextResponse.json(
        {
          error:
            "این شاگرد در حال حاضر در این کلاس ثبت‌نام شده است",
        },
        { status: 409 }
      );
    }

    // ==========================================
    // Enrollment قبلی وجود دارد ولی غیرفعال است
    // → همان رکورد را دوباره فعال کن
    // ==========================================
    if (existingEnrollment) {
      const reactivatedEnrollment =
        await prisma.$transaction(async (tx) => {
          const reactivated =
            await tx.enrollment.update({
              where: {
                id: existingEnrollment.id,
              },

              data: {
                isActive: true,
              },

              include: {
                class: {
                  include: {
                    coach: true,
                  },
                },
              },
            });

          const existingPendingPeriod =
            await tx.tuitionPeriod.findFirst({
              where: {
                memberId,
                classId,
                tuitionId: null,
                isActive: false,
              },
              orderBy: {
                startDate: "desc",
              },
            });

          if (!existingPendingPeriod) {
            const startDate = new Date();
            const endDate = new Date(startDate);
            endDate.setMonth(endDate.getMonth() + 1);

            await tx.tuitionPeriod.create({
              data: {
                memberId,
                classId,
                tuitionId: null,
                totalSessions: Number(
                  reactivated.class.totalSessions || 0
                ),
                usedSessions: 0,
                startDate,
                endDate,
                isActive: false,
              },
            });
          }

          return reactivated;
        });

      return NextResponse.json(
        {
          success: true,
          message:
            "شاگرد با موفقیت دوباره در کلاس فعال شد",
          enrollment: reactivatedEnrollment,
        },
        { status: 200 }
      );
    }

    // ==========================================
    // Enrollment جدید
    // ==========================================
    const newEnrollment = await prisma.$transaction(async (tx) => {
      const created = await tx.enrollment.create({
        data: {
          memberId,
          classId,
        },
        include: {
          class: {
            include: {
              coach: true,
            },
          },
        },
      });

      // دوره شهریه در زمان ثبت‌نام ایجاد می‌شود، اما هنوز فعال نیست.
      // منطق وابسته به دوره فعال بعد از پرداخت شهریه اجرا خواهد شد.
      const startDate = new Date();
      const endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + 1);

      await tx.tuitionPeriod.create({
        data: {
          memberId,
          classId,
          tuitionId: null,
          totalSessions: Number(
            created.class.totalSessions || 0
          ),
          usedSessions: 0,
          startDate,
          endDate,
          isActive: false,
        },
      });

      return created;
    });

    return NextResponse.json(
      {
        success: true,
        message: "شاگرد با موفقیت در کلاس ثبت‌نام شد",
        enrollment: newEnrollment,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "Create enrollment error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "خطا در ثبت‌نام شاگرد در کلاس",
      },
      { status: 500 }
    );
  }
}

// ==========================================
// DELETE
// حذف شاگرد از کلاس
//
// قانون قطعی حذف:
// - شهریه وجود ندارد                → حذف مجاز
// - شهریه وجود دارد + حضور و غیاب نیست → حذف مجاز
// - شهریه وجود دارد + حداقل یک حضور و غیاب → حذف ممنوع
//
// در حالت ممنوع، Enrollment نباید تغییر کند.
// ==========================================
export async function DELETE(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const enrollmentId = Number(id);

    if (!Number.isInteger(enrollmentId)) {
      return NextResponse.json(
        { error: "شناسه ثبت‌نام نامعتبر است" },
        { status: 400 }
      );
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      select: {
        id: true,
        memberId: true,
        classId: true,
        isActive: true,
      },
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "ثبت‌نام موردنظر یافت نشد" },
        { status: 404 }
      );
    }

    // فقط شهریه پرداخت‌شده/فعال را در تصمیم حذف لحاظ می‌کنیم.
    const tuition = await prisma.tuition.findFirst({
      where: {
        memberId: enrollment.memberId,
        classId: enrollment.classId,
        deletedAt: null,
      },
      select: { id: true },
    });

    const attendance = await prisma.attendance.findFirst({
      where: {
        memberId: enrollment.memberId,
        classId: enrollment.classId,
      },
      select: { id: true },
    });

    const hasTuition = Boolean(tuition);
    const hasAttendance = Boolean(attendance);
    const removalLocked = hasTuition && hasAttendance;

    if (removalLocked) {
      return NextResponse.json(
        {
          success: false,
          deleted: false,
          deactivated: false,
          removalLocked: true,
          reason: "برای این شاگرد شهریه و سابقه حضور و غیاب ثبت شده است؛ حذف از کلاس مجاز نیست.",
        },
        { status: 409 }
      );
    }

    // در هر دو حالتِ بدون شهریه یا بدون حضور و غیاب، حذف واقعی Enrollment مجاز است.
    await prisma.enrollment.delete({
      where: { id: enrollmentId },
    });

    return NextResponse.json({
      success: true,
      deleted: true,
      deactivated: false,
      removalLocked: false,
      message: "شاگرد به طور کامل از کلاس حذف شد.",
    });
  } catch (error) {
    console.error("DELETE /api/enrollments/[id] error:", error);

    return NextResponse.json(
      {
        error: "حذف شاگرد از کلاس انجام نشد",
        ...(process.env.NODE_ENV === "development" && {
          details: error?.message,
        }),
      },
      { status: 500 }
    );
  }
}
