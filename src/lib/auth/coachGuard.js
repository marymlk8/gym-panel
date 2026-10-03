import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authGuard";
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
