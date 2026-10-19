import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { toNum } from "@/lib/tuitionShare";

// GET /api/tuitions/plan-options?classId=12
// قیمت پیش‌فرض برنامه‌های مربیِ آن کلاس (برای فرم ثبت پرداخت).
// درصد سهم مربی عمداً برگردانده نمی‌شود؛ فرم به آن نیازی ندارد.
export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const classId = Number(searchParams.get("classId"));

    if (!Number.isInteger(classId) || classId <= 0) {
      return NextResponse.json({ error: "شناسه کلاس معتبر نیست." }, { status: 400 });
    }

    const cls = await prisma.class.findUnique({
      where: { id: classId },
      select: {
        id: true,
        coach: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            workoutPlanPrice: true,
            nutritionPlanPrice: true,
          },
        },
      },
    });

    if (!cls) {
      return NextResponse.json({ error: "کلاس پیدا نشد." }, { status: 404 });
    }

    return NextResponse.json({
      coachId: cls.coach.id,
      coachName: `${cls.coach.firstname} ${cls.coach.lastname}`.trim(),
      workoutPlanPrice: toNum(cls.coach.workoutPlanPrice),
      nutritionPlanPrice: toNum(cls.coach.nutritionPlanPrice),
    });
  } catch (error) {
    console.error("GET /api/tuitions/plan-options error:", error);
    return NextResponse.json({ error: "خطا در دریافت قیمت برنامه‌ها." }, { status: 500 });
  }
}
