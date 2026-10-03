import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope, coachOwnsPeriod } from "@/lib/auth/coachGuard";
import { calculatePlanTotals } from "@/lib/nutrition/calculator";
import { estimatePlan } from "@/lib/workout/energyEstimate";
import { calcBmi, calcAge, calcBmr } from "@/lib/nutrition/bodyCalculator";
import { calculateEnergyBalance } from "@/lib/energy/calculateEnergyBalance";
import { currentPlanWhere } from "@/lib/plans/activePlan";

const ROLES = ["ADMIN", "RECEPTION", "COACH"];

export async function GET(_request, { params }) {
  const auth = await requireAuth(ROLES);
  if (auth.response) return auth.response;

  try {
    const memberId = Number((await params).id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    const now = new Date();
    const member = await prisma.member.findUnique({
      where: { id: memberId },
      select: {
        id: true, firstname: true, lastname: true, birthDay: true, gender: true,
        height: true, initialWeight: true, bodyFat: true, fitnessGoal: true,
        bodyMeasurements: {
          orderBy: { createdAt: "desc" },
          take: 2,
          select: { weight: true, bodyFat: true, bmi: true, createdAt: true },
        },
      },
    });
    if (!member) return NextResponse.json({ error: "شاگرد پیدا نشد." }, { status: 404 });

    const [nutritionPlan, workoutPlan] = await Promise.all([
      prisma.memberNutritionPlan.findFirst({
        where: { memberId, ...currentPlanWhere(now) },
        orderBy: { createdAt: "desc" },
        include: { days: { orderBy: { dayNumber: "asc" }, include: { meals: { include: { items: { include: { food: true } } } } } }, tuitionPeriod: { select: { id: true } } },
      }),
      prisma.memberWorkoutPlan.findFirst({
        where: { memberId, ...currentPlanWhere(now) },
        orderBy: { createdAt: "desc" },
        include: { days: { orderBy: { dayNumber: "asc" }, include: { exercises: true } }, tuitionPeriod: { select: { id: true } } },
      }),
    ]);

    if (auth.user?.role === "COACH") {
      const scope = await resolveCoachScope(auth.user);
      if (scope.response) return scope.response;
      // برنامه‌ی خرید مستقل دوره ندارد؛ دسترسی فقط با مالکیتِ برنامه (مربیِ فروشنده) است.
      const plansToCheck = [nutritionPlan, workoutPlan].filter(Boolean);
      const planOwner = plansToCheck.some((plan) => plan.coachId === scope.coachId);
      for (const plan of plansToCheck) {
        const owns = plan.tuitionPeriodId != null && (await coachOwnsPeriod(scope.coachId, plan.tuitionPeriodId));
        if (!owns && !planOwner) return NextResponse.json({ error: "دسترسی به تحلیل این شاگرد مجاز نیست." }, { status: 403 });
      }
    }

    const latest = member.bodyMeasurements[0] || null;
    const previous = member.bodyMeasurements[1] || null;
    const weight = latest?.weight ?? member.initialWeight ?? null;
    const bmi = latest?.bmi ?? calcBmi(weight, member.height);
    const age = calcAge(member.birthDay, now);
    const bmr = calcBmr({ sex: member.gender, weightKg: weight, heightCm: member.height, age, bodyFat: latest?.bodyFat ?? member.bodyFat });

    const nutritionTotals = nutritionPlan ? calculatePlanTotals(nutritionPlan) : null;
    const nutritionCalories = nutritionTotals?.dailyAverage?.calories ?? null;
    const workoutEstimate = workoutPlan ? estimatePlan(workoutPlan.days, weight) : null;

    const balance = calculateEnergyBalance({
      targetCalories: nutritionPlan?.targetCalories,
      nutritionCalories,
      workoutWeeklyKcal: workoutEstimate?.weeklyKcal?.mid,
      workoutWeeklyKcalLow: workoutEstimate?.weeklyKcal?.low,
      workoutWeeklyKcalHigh: workoutEstimate?.weeklyKcal?.high,
      workoutSessions: workoutEstimate?.sessionsPerWeek,
      weight,
      previousWeight: previous?.weight,
      daysBetweenMeasurements: latest && previous ? (new Date(latest.createdAt).getTime() - new Date(previous.createdAt).getTime()) / 86400000 : null,
    });

    return NextResponse.json({
      member: { id: member.id, name: `${member.firstname} ${member.lastname}`, weight, height: member.height, bmi, goal: member.fitnessGoal, bmr: bmr?.value ?? null },
      nutrition: nutritionPlan ? { id: nutritionPlan.id, title: nutritionPlan.title, targetCalories: nutritionPlan.targetCalories, dailyAverageCalories: nutritionCalories } : null,
      workout: workoutPlan ? { id: workoutPlan.id, title: workoutPlan.title, estimate: workoutEstimate } : null,
      balance,
    });
  } catch (error) {
    console.error("GET /api/members/[id]/energy-balance error:", error);
    return NextResponse.json({ error: "خطا در محاسبه تعادل انرژی." }, { status: 500 });
  }
}
