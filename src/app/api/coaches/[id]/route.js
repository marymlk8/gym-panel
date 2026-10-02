// src/app/api/coaches/[id]/route.js
import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import { parseCoachFinance, serializeCoachFinance } from "@/lib/tuitionShare";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import moment from "moment-jalaali";
import { toEnglishDigits } from "@/lib/formatters";

function parseDate(value) {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function integerOrNull(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const number = Number(value);

  return Number.isInteger(number) ? number : null;
}

function convertJalaliToGregorian(value) {
  if (!value) return null;

  const normalized = toEnglishDigits(value.trim())
    .replace(/-/g, "/")
    .replace(/\s+/g, "");

  const match = normalized.match(
    /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/
  );

  if (!match) return null;

  const [, year, month, day] = match;

  const jalaliDate = moment(
    `${year}/${month.padStart(2, "0")}/${day.padStart(2, "0")}`,
    "jYYYY/jMM/jDD"
  );

  if (!jalaliDate.isValid()) return null;

  if (
    jalaliDate.jYear() !== Number(year) ||
    jalaliDate.jMonth() !== Number(month) - 1 ||
    jalaliDate.jDate() !== Number(day)
  ) {
    return null;
  }

  return jalaliDate.toDate();
}

export async function GET(request, { params }) {
  try {
    // ۱. بررسی دسترسی
    const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
    if (__auth.response) return __auth.response;

    // در Next.js 16 params به صورت Promise است
    const resolvedParams = await params;
    const coachId = Number(resolvedParams?.id);

    if (isNaN(coachId) || coachId <= 0) {
      return apiError("شناسه مربی نامعتبر است.", 400);
    }

    // ۲. استعلام مشخصات کامل مربی، کلاس‌ها و شهریه‌ها
    const coach = await prisma.coach.findUnique({
      where: { id: coachId },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        nationalCode: true,
        phone: true,
        birthDay: true,
        education: true,
        fieldOfStudy: true,
        specialization: true,
        teachingYears: true,
        address: true,
        bio: true,
        image: true,
        classShareType: true,
        classShareValue: true,
        planShareType: true,
        planShareValue: true,
        workoutPlanPrice: true,
        nutritionPlanPrice: true,

        classes: {
          where: { isActive: true },
          select: {
            id: true,
            title: true,
            type: true,
            tuitionAmount: true,
            enrollments: {
              where: { isActive: true },
              select: {
                id: true,
                createdAt: true,
                member: {
                  select: {
                    id: true,
                    firstname: true,
                    lastname: true,
                    phone: true,
                    level: true,
                  },
                },
              },
            },
          },
        },

        tuitions: {
          where: { deletedAt: null },
          orderBy: { paidAt: "desc" },
          take: 10,
          select: {
            id: true,
            amount: true,
            discountAmount: true,
            discountCoachAmount: true,
            paidAt: true,
            paymentMethod: true,
            member: {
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
          },
        },

        _count: {
          select: {
            classes: true,
            tuitions: {
              where: { deletedAt: null },
            },
            workoutTemplates: true,
            memberWorkoutPlans: true,
          },
        },
      },
    });

    if (!coach) {
      return apiError("مربی مورد نظر یافت نشد.", 404);
    }

    // ۳. تجمیع شاگردان یکتا
    const membersMap = new Map();

    coach.classes.forEach((cls) => {
      cls.enrollments.forEach((enrollment) => {
        if (!membersMap.has(enrollment.member.id)) {
          membersMap.set(enrollment.member.id, {
            ...enrollment.member,
            classes: [cls.title],
            enrolledAt: enrollment.createdAt,
          });
        } else {
          membersMap.get(enrollment.member.id).classes.push(cls.title);
        }
      });
    });

    const activeMembers = Array.from(membersMap.values());

    // ۴. تجمیع مبالغ مالی کل مربی
    const totalTuitionAgg = await prisma.tuition.aggregate({
      where: {
        coachId,
        deletedAt: null,
      },
      _sum: {
        amount: true,
        discountCoachAmount: true,
      },
    });

    // سهم واقعی مربی از ریز اقلام ثبت‌شده (پرداخت‌های قدیمی بدون ریز اقلام صفر حساب می‌شوند)
    const shareAgg = await prisma.tuitionItem.aggregate({
      where: { tuition: { coachId, deletedAt: null } },
      _sum: { coachShareAmount: true },
    });

    const financialSummary = {
      totalCollected: Number(totalTuitionAgg._sum.amount || 0),
      totalCoachShare: Number(shareAgg._sum.coachShareAmount || 0),
      // تخفیف‌هایی که از سهم مربی کم شده (قبلاً اشتباهاً «سهم مربی» نامیده می‌شد)
      totalCoachDiscount: Number(
        totalTuitionAgg._sum.discountCoachAmount || 0
      ),
      totalTransactions: coach._count.tuitions,
      recentTuitions: coach.tuitions.map((t) => ({
        ...t,
        amount: Number(t.amount),
        discountAmount: Number(t.discountAmount),
        discountCoachAmount: Number(t.discountCoachAmount || 0),
      })),
    };

    // ۵. برنامه‌های تمرینی و غذایی که این مربی نوشته است (فقط اطلاعات لازم برای لیست)
    const workoutPlans = await prisma.workoutPlanTemplate.findMany({
      where: { coachId },
      orderBy: { id: "desc" },
      select: {
        id: true,
        title: true,
        goal: true,
        daysPerWeek: true,
        isActive: true,
        createdAt: true,
      },
    });

    // صفحه‌ی برنامه غذایی فقط برای ادمین (و مربی) قابل مشاهده است؛
    // پس برای پذیرش لیست را نمی‌فرستیم تا به لینک بدون دسترسی نرسد.
    const canViewNutritionPlans = __auth.user.role === "ADMIN";

    const nutritionPlans = canViewNutritionPlans
      ? await prisma.nutritionPlanTemplate.findMany({
          where: { coachId },
          orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
          select: {
            id: true,
            title: true,
            duration: true,
            isActive: true,
            createdAt: true,
          },
        })
      : [];

    return apiSuccess({
      ...serializeCoachFinance(coach),
      activeMembers,
      financialSummary,
      workoutPlans,
      nutritionPlans,
      canViewNutritionPlans,
    });
  } catch (error) {
    return handleApiError(
      error,
      "خطا در دریافت اطلاعات مربی.",
      "Coach GET Error"
    );
  }
}

export async function PUT(request, { params }) {
  try {
    // فقط مدیر و پذیرش اجازه ویرایش مربی را دارند
    const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
    if (__auth.response) return __auth.response;

    const resolvedParams = await params;
    const coachId = Number(resolvedParams?.id);

    if (isNaN(coachId) || coachId <= 0) {
      return apiError("شناسه مربی نامعتبر است.", 400);
    }

    const body = await request.json();

    const firstname = String(body.firstname || "").trim();
    const lastname = String(body.lastname || "").trim();
    const nationalCode = toEnglishDigits(body.nationalCode || "").trim();
    const phone = toEnglishDigits(body.phone || "").trim();

    if (!firstname || !lastname) {
      return apiError("نام و نام خانوادگی الزامی است.", 400);
    }

    if (!nationalCode) {
      return apiError("کد ملی الزامی است.", 400);
    }

    if (!phone) {
      return apiError("شماره موبایل الزامی است.", 400);
    }

    if (!/^\d{10}$/.test(nationalCode)) {
      return apiError("کد ملی باید ۱۰ رقم باشد.", 400);
    }

    // تاریخ تولد از فرم به صورت جلالی ارسال می‌شود
    let birthDay = null;

    if (body.birthDay) {
      birthDay = convertJalaliToGregorian(String(body.birthDay));

      if (!birthDay) {
        return apiError("تاریخ تولد نامعتبر است.", 400);
      }
    }

    // سابقه مربیگری
    const teachingYears = integerOrNull(body.teachingYears);

    if (
      body.teachingYears !== "" &&
      body.teachingYears !== null &&
      body.teachingYears !== undefined
    ) {
      if (teachingYears === null || teachingYears < 0) {
        return apiError("سابقه مربیگری نامعتبر است.", 400);
      }
    }

    const finance = parseCoachFinance(body);
    if (finance.error) {
      return apiError(finance.error, 400);
    }

    // بررسی وجود مربی
    const existingCoach = await prisma.coach.findUnique({
      where: { id: coachId },
      select: {
        id: true,
      },
    });

    if (!existingCoach) {
      return apiError("مربی مورد نظر یافت نشد.", 404);
    }

    const coach = await prisma.coach.update({
      where: {
        id: coachId,
      },
      data: {
        firstname,
        lastname,
        nationalCode,
        phone,
        education: body.education
          ? String(body.education).trim()
          : null,
        fieldOfStudy: body.fieldOfStudy
          ? String(body.fieldOfStudy).trim()
          : null,
        specialization: body.specialization
          ? String(body.specialization).trim()
          : null,
        teachingYears,
        birthDay,
        address: body.address
          ? String(body.address).trim()
          : null,
        bio: body.bio
          ? String(body.bio).trim()
          : null,
        image: body.image
          ? String(body.image).trim()
          : null,
        // فیلدهای مالی فقط وقتی در body آمده باشند تغییر می‌کنند
        ...finance.data,
      },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        nationalCode: true,
        phone: true,
        education: true,
        fieldOfStudy: true,
        specialization: true,
        teachingYears: true,
        birthDay: true,
        address: true,
        bio: true,
        image: true,
        classShareType: true,
        classShareValue: true,
        planShareType: true,
        planShareValue: true,
        workoutPlanPrice: true,
        nutritionPlanPrice: true,
      },
    });

    return apiSuccess(serializeCoachFinance(coach));
  } catch (error) {
    console.error("PUT /api/coaches/[id] error:", error);

    if (error?.code === "P2002") {
      return apiError(
        "این کد ملی قبلاً برای یک مربی دیگر ثبت شده است.",
        409
      );
    }

    return handleApiError(
      error,
      "خطا در ویرایش اطلاعات مربی.",
      "Coach PUT Error"
    );
  }
}
