import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope, coachCanAccessMember, coachPeriodScope } from "@/lib/auth/coachGuard";
import { currentPlanWhere } from "@/lib/plans/activePlan";
import { GOAL_OPTIONS, calcPlan, resolveCalcBasis } from "@/lib/nutrition/bodyCalculator";
import { loadCalcProfile } from "@/lib/nutrition/calcProfile";
import { reviewPlanTarget } from "@/lib/nutrition/planReview";

export const dynamic = "force-dynamic";

const ROLES = ["ADMIN", "RECEPTION", "COACH"];

/**
 * GET /api/members/[id]/plan-review
 * آیا هدف کالری برنامه‌ی غذایی فعالِ شاگرد با محاسبه‌ی امروز (آخرین وزن + مبنای ثبت‌شده) فاصله دارد؟
 * همیشه { needsReview: false } برمی‌گرداند وقتی برنامه، هدف یا اطلاعات کافی وجود نداشته باشد.
 */
export async function GET(_request, { params }) {
  const auth = await requireAuth(ROLES);
  if (auth.response) return auth.response;

  try {
    const memberId = Number((await params).id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    const scope = await resolveCoachScope(auth.user);
    if (scope.response) return scope.response;
    if (scope.coachId && !(await coachCanAccessMember(scope.coachId, memberId))) {
      return NextResponse.json({ error: "دسترسی به این شاگرد مجاز نیست." }, { status: 403 });
    }

    // مربی فقط برنامه‌ی خودش (یا برنامه‌ی دوره‌ی کلاسِ خودش) را می‌بیند؛ هدف برنامه‌ی مربی دیگر فاش نمی‌شود.
    const now = new Date();
    const planWhere = scope.coachId
      ? {
          memberId,
          AND: [
            currentPlanWhere(now),
            { OR: [{ coachId: scope.coachId }, { tuitionPeriod: coachPeriodScope(scope.coachId) }] },
          ],
        }
      : { memberId, ...currentPlanWhere(now) };

    const plan = await prisma.memberNutritionPlan.findFirst({
      where: planWhere,
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, targetCalories: true },
    });
    if (!plan || plan.targetCalories == null) return NextResponse.json({ needsReview: false });

    const data = await loadCalcProfile(prisma, memberId, scope.coachId ?? null);
    if (!data) return NextResponse.json({ needsReview: false });

    const { profile, saved } = data;
    const basis = resolveCalcBasis(profile, saved);
    const result = calcPlan({
      sex: profile.sex || null,
      weightKg: profile.weightKg,
      heightCm: profile.heightCm,
      age: profile.age,
      bodyFat: profile.bodyFat,
      activity: basis.activity,
      goal: basis.goal,
    });

    const review = reviewPlanTarget({ planTarget: plan.targetCalories, result });
    if (!review) return NextResponse.json({ needsReview: false });

    return NextResponse.json({
      ...review,
      planId: plan.id,
      planTitle: plan.title,
      weightKg: profile.weightKg,
      goalLabel: GOAL_OPTIONS.find((g) => g.value === basis.goal)?.label ?? null,
    });
  } catch (error) {
    console.error("GET /api/members/[id]/plan-review error:", error);
    return NextResponse.json({ error: "خطا در بررسی تناسب برنامه." }, { status: 500 });
  }
}
