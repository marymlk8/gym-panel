import { notFound } from "next/navigation";
import Link from "next/link";
import { Plus, Ruler } from "lucide-react";

import prisma from "@/lib/prisma";
import CoachMemberShell from "@/app/members/[id]/components/CoachMemberShell";
import CalorieCalculator from "@/app/members/[id]/components/CalorieCalculator";
import MemberFitPanel from "@/components/nutrition/MemberFitPanel";
import { getSessionCoach, coachCanAccessMember, coachPeriodScope } from "@/lib/auth/coachGuard";
import { currentPlanWhere } from "@/lib/plans/activePlan";
import { memberPlanInclude } from "@/lib/nutrition/memberNutritionPlan";
import { calculatePlanTotals } from "@/lib/nutrition/calculator";

export const dynamic = "force-dynamic";

/**
 * «بدن و تغذیه» مخصوص مربی: محاسبه‌گر کالری + مقایسه‌ی برنامه‌ی غذایی با نیاز شاگرد.
 * صفحه‌ی ادمین (/members/[id]) برای مربی بسته است، چون کدملی و اطلاعات مالی دارد؛
 * این صفحه فقط داده‌ی لازم برای مربی را می‌خواند و همه‌چیز را به کلاس‌ها/برنامه‌های خودش محدود می‌کند.
 */
export default async function CoachMemberBodyPage({ params }) {
  const { id: rawId } = await params;
  const memberId = Number(rawId);
  if (!Number.isInteger(memberId) || memberId <= 0) notFound();

  const me = await getSessionCoach();
  if (!me || !(await coachCanAccessMember(me.coachId, memberId))) notFound();

  const now = new Date();
  const periodScope = { tuitionPeriod: coachPeriodScope(me.coachId) };
  const mine = { OR: [{ coachId: me.coachId }, { tuitionPeriod: coachPeriodScope(me.coachId) }] };

  const [member, latest, savedCalc, measurementCount, nutritionPlan] = await Promise.all([
    prisma.member.findUnique({
      where: { id: memberId },
      select: {
        birthDay: true,
        height: true,
        initialWeight: true,
        bodyFat: true,
        gender: true,
        fitnessGoal: true,
        medicalConditions: true,
        medications: true,
      },
    }),
    prisma.memberBodyMeasurement.findFirst({
      where: { memberId, weight: { not: null }, ...periodScope },
      orderBy: { createdAt: "desc" },
      select: { weight: true, bodyFat: true },
    }),
    prisma.memberBodyMeasurement.findFirst({
      where: { memberId, calculatedAt: { not: null }, ...periodScope },
      orderBy: { calculatedAt: "desc" },
      select: { calculatedAt: true },
    }),
    prisma.memberBodyMeasurement.count({ where: { memberId, ...periodScope } }),
    prisma.memberNutritionPlan.findFirst({
      where: { memberId, AND: [currentPlanWhere(now), mine] },
      orderBy: { createdAt: "desc" },
      include: memberPlanInclude,
    }),
  ]);
  if (!member) notFound();

  const dailyAverage = nutritionPlan ? calculatePlanTotals(nutritionPlan).dailyAverage : null;

  return (
    <CoachMemberShell memberId={memberId} activeTab="body">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-foreground">بدن و تغذیه</h2>
          <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
            <Link href={`/coach/body-measurements?memberId=${memberId}`} className="inline-flex items-center gap-1 text-primary-800 hover:underline">
              <Ruler size={14} />
              اندازه‌گیری‌های ثبت‌شده
            </Link>
            <Link href={`/coach/body-measurements/new?memberId=${memberId}`} className="inline-flex items-center gap-1 text-primary-800 hover:underline">
              <Plus size={14} />
              ثبت اندازه‌گیری جدید
            </Link>
          </div>
        </div>

        {dailyAverage && (
          <MemberFitPanel
            key={`${savedCalc?.calculatedAt?.toISOString?.() ?? "none"}-${nutritionPlan?.targetCalories ?? "none"}`}
            memberId={memberId}
            dailyAverage={dailyAverage}
            lockBasis
          />
        )}

        <CalorieCalculator
          birthDay={member.birthDay}
          height={member.height}
          initialWeight={member.initialWeight}
          latestWeight={latest?.weight ?? null}
          bodyFat={latest?.bodyFat ?? member.bodyFat ?? null}
          fitnessGoal={member.fitnessGoal}
          gender={member.gender}
          memberId={memberId}
          hasMedical={Boolean(member.medicalConditions?.trim() || member.medications?.trim())}
          hasMeasurement={measurementCount > 0}
          nutritionPlan={
            nutritionPlan
              ? { id: nutritionPlan.id, title: nutritionPlan.title, targetCalories: nutritionPlan.targetCalories }
              : null
          }
        />
      </div>
    </CoachMemberShell>
  );
}
