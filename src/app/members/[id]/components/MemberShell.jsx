import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";

import MemberActionsWrapper from "../MemberActionsWrapper";
import { MemberHeader, MemberTabs } from "./MemberOverview";
import { makeSafeMember } from "@/lib/safeMember";
import { buildHeaderMetrics, pickSavedEnergy } from "@/lib/memberHeaderMetrics";
import { auth } from "@/lib/auth/auth";
import { currentPlanWhere } from "@/lib/plans/activePlan";
import CoachMemberShell from "./CoachMemberShell";

/** هدر + تب‌های مشترک پرونده‌ی شاگرد برای صفحه‌های زیرمجموعه */
export default async function MemberShell({ memberId, activeTab, children, workoutPlanId = null, nutritionPlanId = null }) {
  const id = Number(memberId);
  if (!Number.isInteger(id)) notFound();

  // مربی پرونده‌ی کامل (کدملی، آدرس، شهریه...) نمی‌بیند؛ پوسته‌ی امن مخصوص خودش را می‌گیرد.
  const session = await auth();
  if (session?.user?.role === "COACH") {
    return (
      <CoachMemberShell
        memberId={id}
        activeTab={activeTab === "workout" || activeTab === "nutrition" || activeTab === "body" ? activeTab : "overview"}
        workoutPlanId={workoutPlanId}
        nutritionPlanId={nutritionPlanId}
      >
        {children}
      </CoachMemberShell>
    );
  }

  const now0 = new Date();
  const [member, workoutPlan, nutritionPlan, latestMeasurement, savedEnergyRow, activeNutrition] = await Promise.all([
    prisma.member.findUnique({
      where: { id },
      include: { tuitionPeriods: true },
    }),
    prisma.memberWorkoutPlan.findFirst({
      where: { memberId: id, ...currentPlanWhere(now0) },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    }),
    prisma.memberNutritionPlan.findFirst({
      where: { memberId: id, ...currentPlanWhere(now0) },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    }),
    prisma.memberBodyMeasurement.findFirst({
      where: { memberId: id },
      orderBy: { createdAt: "desc" },
      select: { weight: true, bodyFat: true },
    }),
    prisma.memberBodyMeasurement.findFirst({
      where: { memberId: id, bmr: { not: null } },
      orderBy: { calculatedAt: "desc" },
      select: { bmr: true, tdee: true, targetCalories: true, goalType: true, activityLevel: true, calculatedAt: true, weight: true },
    }),
    prisma.memberNutritionPlan.findFirst({
      where: { memberId: id, isActive: true },
      orderBy: { createdAt: "desc" },
      select: { targetCalories: true },
    }),
  ]);
  if (!member) notFound();

  const safeMember = makeSafeMember(member);
  const headerMetrics = buildHeaderMetrics({
    member,
    latestMeasurement,
    savedEnergy: pickSavedEnergy(savedEnergyRow ? [savedEnergyRow] : []),
    nutritionPlan: activeNutrition,
  });
  const now = new Date();
  const isActive = member.tuitionPeriods.some(
    (p) =>
      p.isActive &&
      new Date(p.endDate) >= now &&
      Number(p.usedSessions) < Number(p.totalSessions)
  );

  const rawPhoto = member.photo || member.profileImage || member.avatar || member.image || null;
  const photo =
    rawPhoto && typeof rawPhoto === "string" && !rawPhoto.startsWith("http") && !rawPhoto.startsWith("/")
      ? `/${rawPhoto}`
      : rawPhoto;

  return (
    <div className="space-y-5 text-right" dir="rtl">
      <MemberHeader
        member={safeMember}
        photo={photo}
        isActive={isActive}
        metrics={headerMetrics}
        actions={<MemberActionsWrapper member={safeMember} />}
      />
      <MemberTabs
        memberId={member.id}
        activeTab={activeTab}
        workoutPlanId={workoutPlanId ?? workoutPlan?.id ?? null}
        nutritionPlanId={nutritionPlanId ?? nutritionPlan?.id ?? null}
      />
      {children}
    </div>
  );
}
