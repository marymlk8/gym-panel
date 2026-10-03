import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { visibleToCoachWhere } from "@/lib/plans/visibility";
import { toNum } from "@/lib/tuitionShare";

// GET /api/tuitions/plan-templates?coachId=5
// قالب‌های برنامه‌ای که این مربی می‌تواند بفروشد/اختصاص دهد:
// قالب‌های خودش + قالب‌های عمومی مربی‌های دیگر (فقط فعال‌ها).
// خروجی: { workout: [...], nutrition: [...] } و در هر کدام قالب‌های خودِ مربی اول می‌آیند.
// هر قالب قیمت خودش را (isFree / price) هم دارد تا فرم فروش قیمت را خودکار پر کند.
export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const coachId = Number(searchParams.get("coachId"));

    if (!Number.isInteger(coachId) || coachId <= 0) {
      return NextResponse.json({ error: "شناسه مربی معتبر نیست." }, { status: 400 });
    }

    const where = { isActive: true, ...visibleToCoachWhere(coachId) };
    const coachSelect = { select: { id: true, firstname: true, lastname: true } };

    const [workout, nutrition] = await Promise.all([
      prisma.workoutPlanTemplate.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true, title: true, goal: true, daysPerWeek: true,
          isFree: true, price: true,
          visibility: true, coachId: true, coach: coachSelect,
        },
      }),
      prisma.nutritionPlanTemplate.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        select: {
          id: true, title: true, duration: true,
          isFree: true, price: true,
          visibility: true, coachId: true, coach: coachSelect,
        },
      }),
    ]);

    const shape = (t) => ({
      id: t.id,
      title: t.title,
      own: t.coachId === coachId,
      visibility: t.visibility,
      ownerName: t.coach ? `${t.coach.firstname} ${t.coach.lastname}`.trim() : null,
      goal: t.goal ?? null,
      daysPerWeek: t.daysPerWeek ?? null,
      duration: t.duration ?? null,
      // قیمت خودِ برنامه: isFree ← رایگان، price=null ← قیمت‌گذاری نشده (قیمت پیش‌فرض مربی استفاده می‌شود)
      isFree: Boolean(t.isFree),
      price: toNum(t.price),
    });
    const ownFirst = (a, b) => Number(b.own) - Number(a.own);

    return NextResponse.json({
      workout: workout.map(shape).sort(ownFirst),
      nutrition: nutrition.map(shape).sort(ownFirst),
    });
  } catch (error) {
    console.error("GET /api/tuitions/plan-templates error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست برنامه‌ها." }, { status: 500 });
  }
}
