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
 * آیا این شاگرد مربوط به همین مربی است؟
 *  • در یکی از کلاس‌های او ثبت‌نام دارد (فعال یا سابق)، یا
 *  • برنامه‌ی مستقل (بدون کلاس) از همین مربی خریده است.
 */
export async function coachOwnsMember(coachId, memberId) {
  const found = await prisma.enrollment.findFirst({
    where: { memberId, class: { coachId } },
    select: { id: true },
  });
  if (found) return true;

  const planBuyer = await prisma.tuition.findFirst({
    where: { memberId, coachId, classId: null, deletedAt: null },
    select: { id: true },
  });
  return Boolean(planBuyer);
}

/**
 * شرط Prisma برای «دوره‌هایی که مال این مربی‌اند»:
 * دوره‌ی کلاسِ خودش، یا دوره‌ی بدون کلاس که پرداختش به نام خودش ثبت شده (خرید مستقل برنامه).
 * @returns {object} فیلتر قابل‌استفاده در where روی tuitionPeriod
 */
export function coachPeriodScope(coachId) {
  return {
    OR: [
      { class: { coachId } },
      { classId: null, tuition: { coachId, deletedAt: null } },
    ],
  };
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

/** آیا این دوره‌ی شهریه مال همین مربی است؟ (کلاسِ او، یا خرید مستقل برنامه از او) */
export async function coachOwnsPeriod(coachId, periodId) {
  const found = await prisma.tuitionPeriod.findFirst({
    where: { id: periodId, ...coachPeriodScope(coachId) },
    select: { id: true },
  });
  return Boolean(found);
}
