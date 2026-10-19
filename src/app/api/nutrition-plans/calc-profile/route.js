import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope } from "@/lib/auth/coachGuard";
import { loadCalcProfile } from "@/lib/nutrition/calcProfile";

export const dynamic = "force-dynamic";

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

    const data = await loadCalcProfile(prisma, memberId, ownCoachId);
    if (!data) {
      return NextResponse.json({ error: "شاگرد پیدا نشد." }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("GET /api/nutrition-plans/calc-profile error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات شاگرد." }, { status: 500 });
  }
}
