import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authGuard";
import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";

/**
 * فقط حساب COACH که به پرونده‌ی مربی متصل است.
 * نقش و فعال‌بودن از دیتابیس چک می‌شود (نه فقط JWT).
 *
 *   const { coach, response } = await requireCoach();
 *   if (response) return response;
 */
export async function requireCoach() {
  const guard = await requireAuth(["COACH"]);
  if (guard.response) return { coach: null, response: guard.response };

  const user = await prisma.user.findUnique({
    where: { id: Number(guard.user.id) },
    select: { coachId: true },
  });

  if (!user?.coachId) {
    return {
      coach: null,
      response: NextResponse.json(
        { error: "حساب کاربری به پرونده مربی متصل نشده است." },
        { status: 404 }
      ),
    };
  }

  return { coach: { id: user.coachId }, response: null };
}

/**
 * آیا این شاگرد در یکی از کلاس‌های همین مربی ثبت‌نام (فعال یا سابق) دارد؟
 */
export async function coachOwnsMember(coachId, memberId) {
  const found = await prisma.enrollment.findFirst({
    where: { memberId, class: { coachId } },
    select: { id: true },
  });
  return Boolean(found);
}

/** آیا این کلاس مال همین مربی است؟ */
export async function coachOwnsClass(coachId, classId) {
  const found = await prisma.class.findFirst({
    where: { id: classId, coachId },
    select: { id: true },
  });
  return Boolean(found);
}

/**
 * برای routeهایی که چند نقش دارند (ADMIN/RECEPTION/COACH):
 *   const scope = await resolveCoachScope(auth.user);
 *   if (scope.response) return scope.response;
 *   // scope.coachId === null یعنی ادمین/منشی (بدون محدودیت)
 */
export async function resolveCoachScope(user) {
  if (user?.role !== "COACH") return { coachId: null, response: null };

  const row = await prisma.user.findUnique({
    where: { id: Number(user.id) },
    select: { coachId: true },
  });

  if (!row?.coachId) {
    return {
      coachId: null,
      response: NextResponse.json(
        { error: "حساب کاربری به پرونده مربی متصل نشده است." },
        { status: 404 }
      ),
    };
  }

  return { coachId: row.coachId, response: null };
}

/** آیا این دوره‌ی شهریه مربوط به یکی از کلاس‌های همین مربی است؟ */
export async function coachOwnsPeriod(coachId, periodId) {
  const found = await prisma.tuitionPeriod.findFirst({
    where: { id: periodId, ...coachPeriodScope(coachId) },
    select: { id: true },
  });
  return Boolean(found);
}


/**
 * دامنه‌ی کامل دوره‌های قابل دسترسی مربی:
 * ۱) دوره‌های کلاس‌هایی که مربی صاحب آن‌هاست
 * ۲) دوره‌های خرید مستقل برنامه که بدون کلاس و با coachId همین مربی ثبت شده‌اند.
 */
export function coachPeriodScope(coachId) {
  return {
    OR: [
      { class: { coachId } },
      { classId: null, tuition: { coachId } },
    ],
  };
}


/**
 * مربیِ نشست جاری برای Server Componentها (صفحه‌ها، نه APIها).
 * نقش و فعال‌بودن از دیتابیس چک می‌شود؛ اگر کاربر مربیِ معتبر نباشد null برمی‌گردد.
 *
 *   const me = await getSessionCoach();
 *   if (!me) return <Notice>...</Notice>;
 */
export async function getSessionCoach() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "COACH") return null;

  const user = await prisma.user.findUnique({
    where: { id: Number(session.user.id) },
    select: { role: true, isActive: true, coachId: true },
  });

  if (!user?.isActive || user.role !== "COACH" || !user.coachId) return null;
  return { coachId: user.coachId, userId: Number(session.user.id) };
}

/**
 * آیا این شاگرد «شاگرد این مربی» حساب می‌شود؟ یکی از این سه حالت کافی است:
 *  ۱) ثبت‌نام (فعال یا سابق) در یکی از کلاس‌های همین مربی؛
 *  ۲) خرید مستقل برنامه از همین مربی (بدون کلاس)؛
 *  ۳) برنامه‌ی تمرینی/غذایی‌ای که به نام همین مربی برایش ثبت شده.
 * (مورد ۲ و ۳ برای شاگردانی است که فقط برنامه خریده‌اند و در هیچ کلاسی نیستند.)
 */
export async function coachCanAccessMember(coachId, memberId) {
  if (!coachId || !memberId) return false;

  const [enrollment, purchase, workoutPlan, nutritionPlan] = await Promise.all([
    prisma.enrollment.findFirst({
      where: { memberId, class: { coachId } },
      select: { id: true },
    }),
    prisma.tuition.findFirst({
      where: { memberId, coachId, classId: null, deletedAt: null },
      select: { id: true },
    }),
    prisma.memberWorkoutPlan.findFirst({
      where: { memberId, coachId },
      select: { id: true },
    }),
    prisma.memberNutritionPlan.findFirst({
      where: { memberId, coachId },
      select: { id: true },
    }),
  ]);

  return Boolean(enrollment || purchase || workoutPlan || nutritionPlan);
}
