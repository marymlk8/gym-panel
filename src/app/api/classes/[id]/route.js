import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { parseId } from "@/lib/classSchedule";
import {
  normalizeTitle,
  parsePositiveInt,
  normalizeClassType,
  parseTuitionAmount,
  getActiveTuitionClassIds,
} from "@/lib/classValidation";

// ======================================================
// این فایل مسئول خودِ کلاس است: گرفتن اطلاعات، ویرایش، فعال/
// غیرفعال کردن و حذف.
//
// برنامه‌های زمانی (schedules) در مسیر جدای
// /api/classes/[id]/schedules مدیریت می‌شوند؛ قبلاً به‌اشتباه
// همان منطق اینجا هم کپی شده بود که باعث می‌شد GET این مسیر
// به‌جای اطلاعات کلاس، آرایه‌ی schedules برگرداند و PATCH/DELETE
// اصلاً وجود نداشته باشند.
// ======================================================

const CLASS_INCLUDE = {
  coach: true,

  enrollments: {
    include: { member: true },
  },

  schedules: {
    orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
  },

  _count: {
    select: { enrollments: true },
  },
};

async function enrichWithTuitionFlags(classItem) {
  const activeTuitionClassIds = await getActiveTuitionClassIds(prisma, [
    classItem.id,
  ]);

  return {
    ...classItem,
    hasActiveTuition: activeTuitionClassIds.has(classItem.id),
    canDeactivate: !activeTuitionClassIds.has(classItem.id),
  };
}

// ======================================================
// GET /api/classes/[id]
// ======================================================

export async function GET(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const classId = parseId(id);

    if (!classId) {
      return apiError("شناسه کلاس نامعتبر است", 400);
    }

    const classItem = await prisma.class.findUnique({
      where: { id: classId },
      include: CLASS_INCLUDE,
    });

    if (!classItem) {
      return apiError("کلاس مورد نظر پیدا نشد", 404);
    }

    return apiSuccess(await enrichWithTuitionFlags(classItem));
  } catch (error) {
    return handleApiError(
      error,
      "خطا در دریافت اطلاعات کلاس",
      "GET /api/classes/[id] error:"
    );
  }
}

// ======================================================
// PATCH /api/classes/[id]
//
// ویرایش هر ترکیبی از: title, coachId, type, tuitionAmount,
// totalSessions, isActive. فقط فیلدهایی که در body ارسال شده‌اند
// تغییر می‌کنند.
//
// غیرفعال کردن (isActive: false) وقتی مجاز نیست که کلاس یک
// TuitionPeriod فعال و استفاده‌نشده داشته باشد — دقیقاً همان
// قانونی که در لیست کلاس‌ها (hasActiveTuition) اعمال می‌شود.
// ======================================================

export async function PATCH(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const classId = parseId(id);

    if (!classId) {
      return apiError("شناسه کلاس نامعتبر است", 400);
    }

    const existing = await prisma.class.findUnique({
      where: { id: classId },
      select: { id: true, isActive: true },
    });

    if (!existing) {
      return apiError("کلاس مورد نظر پیدا نشد", 404);
    }

    const body = await request.json();
    const data = {};

    if (body.title !== undefined) {
      const normalizedTitle = normalizeTitle(body.title);

      if (!normalizedTitle) {
        return apiError("عنوان کلاس الزامی است.", 400);
      }

      data.title = normalizedTitle;
    }

    if (body.coachId !== undefined) {
      const parsedCoachId = parsePositiveInt(body.coachId);

      if (!parsedCoachId) {
        return apiError("مربی انتخاب‌شده معتبر نیست.", 400);
      }

      const coach = await prisma.coach.findUnique({
        where: { id: parsedCoachId },
        select: { id: true },
      });

      if (!coach) {
        return apiError("مربی انتخاب‌شده پیدا نشد.", 404);
      }

      data.coachId = parsedCoachId;
    }

    if (body.type !== undefined) {
      const classType = normalizeClassType(body.type);

      if (!classType) {
        return apiError("نوع کلاس معتبر نیست.", 400);
      }

      data.type = classType;
    }

    if (body.tuitionAmount !== undefined) {
      const parsedTuitionAmount = parseTuitionAmount(body.tuitionAmount);

      if (!parsedTuitionAmount) {
        return apiError("مبلغ شهریه کلاس باید بیشتر از صفر باشد.", 400);
      }

      data.tuitionAmount = parsedTuitionAmount;
    }

    if (body.totalSessions !== undefined) {
      const parsedTotalSessions = parsePositiveInt(body.totalSessions);

      if (!parsedTotalSessions) {
        return apiError("تعداد جلسات کلاس معتبر نیست.", 400);
      }

      data.totalSessions = parsedTotalSessions;
    }

    if (body.isActive !== undefined) {
      const nextIsActive = Boolean(body.isActive);

      if (existing.isActive && !nextIsActive) {
        const activeTuitionClassIds = await getActiveTuitionClassIds(prisma, [
          classId,
        ]);

        if (activeTuitionClassIds.has(classId)) {
          return apiError(
            "امکان غیرفعال کردن این کلاس وجود ندارد؛ حداقل یک شاگرد دوره شهریه فعال دارد.",
            409
          );
        }
      }

      data.isActive = nextIsActive;
    }

    if (Object.keys(data).length === 0) {
      return apiError("حداقل یک فیلد برای ویرایش ارسال کنید.", 400);
    }

    const updated = await prisma.class.update({
      where: { id: classId },
      data,
      include: CLASS_INCLUDE,
    });

    return apiSuccess(await enrichWithTuitionFlags(updated));
  } catch (error) {
    return handleApiError(
      error,
      "خطا در ویرایش کلاس",
      "PATCH /api/classes/[id] error:"
    );
  }
}

// ======================================================
// DELETE /api/classes/[id]
//
// حذف کامل فقط برای کلاس‌هایی که هیچ ثبت‌نامی (حتی غیرفعال)
// نداشته‌اند مجاز است — یعنی کلاس‌هایی که اشتباهی ساخته شده‌اند.
// برای کلاسی که سابقه دارد، راه درست غیرفعال‌سازی (PATCH با
// isActive:false) است، نه حذف کامل رکوردها.
//
// محدود به ADMIN است چون عملیات مخرب و برگشت‌ناپذیر است.
// ======================================================

export async function DELETE(request, { params }) {
  const __auth = await requireAuth(["ADMIN"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const classId = parseId(id);

    if (!classId) {
      return apiError("شناسه کلاس نامعتبر است", 400);
    }

    const existing = await prisma.class.findUnique({
      where: { id: classId },
      select: {
        id: true,
        _count: { select: { enrollments: true } },
      },
    });

    if (!existing) {
      return apiError("کلاس مورد نظر پیدا نشد", 404);
    }

    if (existing._count.enrollments > 0) {
      return apiError(
        "این کلاس دارای ثبت‌نام است و قابل حذف نیست؛ به‌جای حذف، آن را غیرفعال کنید.",
        409
      );
    }

    await prisma.class.delete({ where: { id: classId } });

    return apiSuccess({ message: "کلاس با موفقیت حذف شد." });
  } catch (error) {
    return handleApiError(
      error,
      "خطا در حذف کلاس",
      "DELETE /api/classes/[id] error:"
    );
  }
}
