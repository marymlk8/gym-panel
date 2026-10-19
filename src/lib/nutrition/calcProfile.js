// src/lib/nutrition/calcProfile.js
// منبع واحد «اطلاعات شاگرد برای محاسبه‌گر کالری»:
//   وزن (آخرین اندازه‌گیری)، قد، سن، چربی، جنسیت، هدف ورزشی، روزهای تمرین در هفته
//   + آخرین «ثبت محاسبه‌گر» (سطح فعالیت و هدفی که مربی ذخیره کرده).
// هم API پروفایل (calc-profile) و هم API بازنگری برنامه (plan-review) از همین‌جا می‌خوانند.

import { calcAge, activityFromSessions } from "@/lib/nutrition/bodyCalculator";
import { coachPeriodScope } from "@/lib/auth/coachGuard";
import { currentPlanWhere } from "@/lib/plans/activePlan";

// مقدار enum جنسیت را به MALE/FEMALE استاندارد می‌کند؛ ناشناخته → null (مربی دستی انتخاب می‌کند).
export function normalizeSex(gender) {
  const v = String(gender ?? "").trim().toUpperCase();
  if (["MALE", "M", "MAN"].includes(v)) return "MALE";
  if (["FEMALE", "F", "WOMAN"].includes(v)) return "FEMALE";
  return null;
}


/**
 * @param prisma       کلاینت پریزما
 * @param memberId     شناسه‌ی شاگرد
 * @param ownCoachId   اگر مربی است، شناسه‌ی او (فقط داده‌ی کلاس‌های خودش خوانده می‌شود)؛ وگرنه null
 * @returns { member, profile, saved } یا null اگر شاگرد پیدا نشود
 */
export async function loadCalcProfile(prisma, memberId, ownCoachId = null) {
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
  if (!member) return null;

  // اندازه‌گیری‌ها: مربی فقط اندازه‌گیری‌های کلاس‌های خودش را می‌بیند.
  const measurementScope = ownCoachId
    ? { tuitionPeriod: coachPeriodScope(ownCoachId) }
    : {};

  const [latestWeight, latestFat, latestCalc, enrollments, memberSchedules, workoutPlan] = await Promise.all([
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
    // آخرین «ثبت محاسبه‌گر» (سطح فعالیت و هدفی که مربی خودش انتخاب و ذخیره کرده)
    prisma.memberBodyMeasurement.findFirst({
      where: { memberId, calculatedAt: { not: null }, ...measurementScope },
      orderBy: { calculatedAt: "desc" },
      select: { activityLevel: true, goalType: true, targetCalories: true, calculatedAt: true },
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
    // برنامه‌ی تمرینیِ جاریِ واقعیِ شاگرد (مربی فقط برنامه‌ی خودش را می‌بیند)
    prisma.memberWorkoutPlan.findFirst({
      where: {
        memberId,
        AND: [
          currentPlanWhere(new Date()),
          ownCoachId ? { OR: [{ coachId: ownCoachId }, { tuitionPeriod: coachPeriodScope(ownCoachId) }] } : {},
        ],
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, days: { select: { _count: { select: { exercises: true } } } } },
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

  // جلسات واقعی برنامه‌ی تمرینی (روزهایی که حرکت دارند) مرجع بهتری از برنامه‌ی کلاس‌هاست
  const workoutSessions = (workoutPlan?.days ?? []).filter((d) => d._count.exercises > 0).length;
  const activitySource = workoutSessions > 0 ? "workout" : weeklySessions > 0 ? "classes" : null;
  const sessionsForActivity = workoutSessions > 0 ? workoutSessions : weeklySessions;

  const weightKg = latestWeight?.weight ?? member.initialWeight ?? null;

  return {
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
      workoutSessions,
      activitySource, // "workout" | "classes" | null
      suggestedActivity: activityFromSessions(sessionsForActivity),
      hasMedicalFlags: Boolean(member.medicalConditions?.trim() || member.medications?.trim()),
    },
    saved: latestCalc
      ? {
          activityLevel: latestCalc.activityLevel ?? null,
          // در پایگاه‌داده فقط loss | gain | maintain ذخیره می‌شود
          goalType: latestCalc.goalType ?? null,
          targetCalories: latestCalc.targetCalories ?? null,
          calculatedAt: latestCalc.calculatedAt,
        }
      : null,
  };
}
