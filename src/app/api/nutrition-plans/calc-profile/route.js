import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope, coachPeriodScope } from "@/lib/auth/coachGuard";
import { calcAge } from "@/lib/nutrition/bodyCalculator";

export const dynamic = "force-dynamic";

// مقدار enum جنسیت را به MALE/FEMALE استاندارد می‌کند؛ ناشناخته → null (مربی دستی انتخاب می‌کند).
function normalizeSex(gender) {
  const v = String(gender ?? "").trim().toUpperCase();
  if (["MALE", "M", "MAN"].includes(v)) return "MALE";
  if (["FEMALE", "F", "WOMAN"].includes(v)) return "FEMALE";
  return null;
}

// تعداد روزهای تمرین در هفته → پیشنهاد سطح فعالیت
function activityFromDays(days) {
  if (!days) return null;
  if (days <= 2) return "LIGHT";
  if (days <= 5) return "MODERATE";
  return "HIGH";
}

/**
 * GET /api/nutrition-plans/calc-profile
 *   بدون memberId → فهرست شاگردها برای انتخاب (مربی: فقط شاگردهای فعال کلاس‌های خودش)
 *   با memberId   → اطلاعات لازم برای محاسبه‌گر کالری
 *
 * فقط ADMIN و COACH (همان نقش‌هایی که ویرایش برنامه غذایی دارند).
 * اطلاعات پزشکی به مربی نشان داده نمی‌شود؛ فقط یک پرچم «ثبت شده».
 */
export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "COACH"]);
  if (__auth.response) return __auth.response;

  try {
    const scope = await resolveCoachScope(__auth.user);
    if (scope.response) return scope.response;
    const ownCoachId = scope.coachId;

    const { searchParams } = new URL(request.url);
    const rawId = searchParams.get("memberId");

    // ---- فهرست شاگردها ----
    if (!rawId) {
      const members = await prisma.member.findMany({
        where: ownCoachId
          ? { OR: [ { enrollments: { some: { isActive: true, class: { coachId: ownCoachId } } } }, { tuitionPeriods: { some: { isActive: true, endDate: { gte: new Date() }, classId: null, tuition: { coachId: ownCoachId, deletedAt: null } } } } ] }
          : undefined,
        orderBy: [{ firstname: "asc" }, { lastname: "asc" }],
        take: 300,
        select: { id: true, firstname: true, lastname: true },
      });
      return NextResponse.json({ members });
    }

    // ---- پروفایل یک شاگرد ----
    const memberId = Number(rawId);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    if (ownCoachId) {
      const memberAllowed = await prisma.member.count({ where: { id: memberId, OR: [ { enrollments: { some: { isActive: true, class: { coachId: ownCoachId } } } }, { tuitionPeriods: { some: { isActive: true, endDate: { gte: new Date() }, classId: null, tuition: { coachId: ownCoachId, deletedAt: null } } } } ] } });
      if (memberAllowed === 0) {
        return NextResponse.json({ error: "شاگرد موردنظر پیدا نشد." }, { status: 404 });
      }
    }

    const member = await prisma.member.findUnique({
      where: { id: memberId },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        height: true,
        initialWeight: true,
        bodyFat: true,
        birthDay: true,
        gender: true,
        fitnessGoal: true,
        medicalConditions: true,
        medications: true,
      },
    });
    if (!member) {
      return NextResponse.json({ error: "شاگرد پیدا نشد." }, { status: 404 });
    }

    // اندازه‌گیری‌ها: مربی فقط اندازه‌گیری‌های کلاس‌های خودش را می‌بیند.
    const measurementScope = ownCoachId
      ? { tuitionPeriod: coachPeriodScope(ownCoachId) }
      : {};

    const [latestWeight, latestFat, enrollments, memberSchedules] = await Promise.all([
      prisma.memberBodyMeasurement.findFirst({
        where: { memberId, weight: { not: null }, ...measurementScope },
        orderBy: { createdAt: "desc" },
        select: { weight: true },
      }),
      prisma.memberBodyMeasurement.findFirst({
        where: { memberId, bodyFat: { not: null }, ...measurementScope },
        orderBy: { createdAt: "desc" },
        select: { bodyFat: true },
      }),
      prisma.enrollment.findMany({
        where: {
          memberId,
          isActive: true,
          ...(ownCoachId ? { class: { coachId: ownCoachId } } : {}),
        },
        select: {
          class: { select: { type: true, schedules: { select: { dayOfWeek: true } } } },
        },
      }),
      prisma.memberSchedule.findMany({
        where: { memberId, ...(ownCoachId ? { class: { coachId: ownCoachId } } : {}) },
        select: { dayOfWeek: true },
      }),
    ]);

    // روزهای تمرین در هفته: کلاس گروهی از برنامه‌ی کلاس، خصوصی/نیمه‌خصوصی از برنامه‌ی خود شاگرد.
    const days = new Set(memberSchedules.map((s) => s.dayOfWeek));
    for (const e of enrollments) {
      if (e.class?.type === "GROUP") {
        for (const s of e.class.schedules) days.add(s.dayOfWeek);
      }
    }
    const weeklySessions = days.size;

    const weightKg = latestWeight?.weight ?? member.initialWeight ?? null;

    return NextResponse.json({
      member: { id: member.id, name: `${member.firstname} ${member.lastname}` },
      profile: {
        sex: normalizeSex(member.gender),
        age: calcAge(member.birthDay),
        heightCm: member.height ?? null,
        weightKg,
        weightSource: latestWeight?.weight != null ? "measurement" : member.initialWeight != null ? "initial" : null,
        bodyFat: latestFat?.bodyFat ?? member.bodyFat ?? null,
        fitnessGoal: member.fitnessGoal ?? null,
        weeklySessions,
        suggestedActivity: activityFromDays(weeklySessions),
        hasMedicalFlags: Boolean(member.medicalConditions?.trim() || member.medications?.trim()),
      },
    });
  } catch (error) {
    console.error("GET /api/nutrition-plans/calc-profile error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات شاگرد." }, { status: 500 });
  }
}
