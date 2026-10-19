import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope, coachCanAccessMember, coachPeriodScope } from "@/lib/auth/coachGuard";
import { GOAL_OPTIONS } from "@/lib/nutrition/bodyCalculator";

// هدف محاسبه‌گر کامل ذخیره می‌شود (قبلاً به سه مقدار loss|gain|maintain تبدیل می‌شد و «کات» با «کاهش وزن» یکی می‌شد)
const VALID_GOALS = new Set(GOAL_OPTIONS.map((g) => g.value));

const ACTIVITY_LEVELS = ["SEDENTARY", "LIGHT", "MODERATE", "HIGH", "VERY_HIGH"];

// POST /api/members/[id]/body-measurements/energy
// ذخیره نتایج CalorieCalculator در آخرین رکورد MemberBodyMeasurement
export async function POST(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;

  try {
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    // مربی فقط روی شاگردهای خودش می‌تواند نتیجه‌ی محاسبه‌گر را ذخیره کند.
    const scope = await resolveCoachScope(__auth.user);
    if (scope.response) return scope.response;
    if (scope.coachId && !(await coachCanAccessMember(scope.coachId, id))) {
      return NextResponse.json({ error: "این شاگرد متعلق به شما نیست." }, { status: 403 });
    }

    const body = await request.json();
    const bmr = Number(body.bmr);
    const tdee = Number(body.tdee);
    const targetCalories = Number(body.targetCalories);
    const goalType = VALID_GOALS.has(body.goalType) ? body.goalType : null;
    const activityLevel = ACTIVITY_LEVELS.includes(body.activityLevel) ? body.activityLevel : null;

    // اعتبارسنجی مقادیر
    if (
      !Number.isFinite(bmr) || bmr < 500 || bmr > 5000 ||
      !Number.isFinite(tdee) || tdee < 500 || tdee > 10000 ||
      !Number.isFinite(targetCalories) || targetCalories < 800 || targetCalories > 6000 ||
      !goalType
    ) {
      return NextResponse.json(
        { error: "مقادیر ورودی معتبر نیستند" },
        { status: 400 }
      );
    }

    // پیدا کردن آخرین رکورد اندازه‌گیری این شاگرد.
    // مربی فقط روی اندازه‌گیری‌های دوره‌های کلاسِ خودش می‌نویسد؛ رکورد مربی دیگر هرگز دست نمی‌خورد.
    const latestMeasurement = await prisma.memberBodyMeasurement.findFirst({
      where: {
        memberId: id,
        ...(scope.coachId ? { tuitionPeriod: coachPeriodScope(scope.coachId) } : {}),
      },
      orderBy: { createdAt: "desc" },
    });

    if (!latestMeasurement) {
      return NextResponse.json(
        { error: "رکورد اندازه‌گیری بدنی یافت نشد. ابتدا اندازه‌گیری ثبت کنید." },
        { status: 404 }
      );
    }

    // به‌روزرسانی رکورد موجود
    const updated = await prisma.memberBodyMeasurement.update({
      where: { id: latestMeasurement.id },
      data: {
        bmr,
        tdee,
        targetCalories,
        goalType,
        activityLevel,
        calculatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        id: updated.id,
        bmr: updated.bmr,
        tdee: updated.tdee,
        targetCalories: updated.targetCalories,
        goalType: updated.goalType,
        calculatedAt: updated.calculatedAt,
      },
    });
  } catch (error) {
    console.error("Energy save error:", error);
    return NextResponse.json(
      { error: "خطا در ذخیره‌سازی" },
      { status: 500 }
    );
  }
}

// GET /api/members/[id]/body-measurements/energy
// بازیابی آخرین نتایج ذخیره‌شده
export async function GET(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;

  try {
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    // مثل POST: مربی فقط شاگردهای خودش را می‌خواند، و فقط اندازه‌گیری‌های دوره‌های کلاسِ خودش را.
    const scope = await resolveCoachScope(__auth.user);
    if (scope.response) return scope.response;
    if (scope.coachId && !(await coachCanAccessMember(scope.coachId, id))) {
      return NextResponse.json({ error: "این شاگرد متعلق به شما نیست." }, { status: 403 });
    }

    const measurement = await prisma.memberBodyMeasurement.findFirst({
      where: {
        memberId: id,
        bmr: { not: null }, // فقط رکوردهایی که محاسبه شده‌اند
        ...(scope.coachId ? { tuitionPeriod: coachPeriodScope(scope.coachId) } : {}),
      },
      orderBy: { calculatedAt: "desc" },
      select: {
        id: true,
        bmr: true,
        tdee: true,
        targetCalories: true,
        goalType: true,
        activityLevel: true,
        calculatedAt: true,
        weight: true,
        height: true,
      },
    });

    if (!measurement) {
      return NextResponse.json({ data: null });
    }

    return NextResponse.json({ data: measurement });
  } catch (error) {
    console.error("Energy fetch error:", error);
    return NextResponse.json(
      { error: "خطا در بازیابی" },
      { status: 500 }
    );
  }
}
