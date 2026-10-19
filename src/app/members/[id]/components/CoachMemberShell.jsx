import PlanReviewBanner from "@/components/nutrition/PlanReviewBanner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";

import prisma from "@/lib/prisma";
import { Avatar, Badge } from "@/components/ui";
import { getSessionCoach, coachCanAccessMember } from "@/lib/auth/coachGuard";
import { coachPeriodScope } from "@/lib/auth/coachGuard";
import { currentPlanWhere } from "@/lib/plans/activePlan";
import { getFitnessGoalText, getLevelLabel } from "@/lib/memberLabels";

/**
 * پوسته‌ی «پرونده‌ی شاگرد» مخصوص نقش مربی.
 *
 * به‌جای MemberShell مدیر (که کدملی، آدرس، بیمه، شهریه و... را نشان می‌دهد) فقط
 * داده‌ی لازم برای مربی را می‌خواند و فقط تب‌هایی را نشان می‌دهد که مربی به آن‌ها دسترسی دارد.
 *
 * دسترسی: شاگردِ این مربی (کلاس / خرید مستقل برنامه / برنامه‌ی ثبت‌شده)؛ وگرنه 404.
 *
 * activeTab: "overview" | "workout" | "nutrition" | "body"
 */
export default async function CoachMemberShell({
  memberId,
  activeTab,
  children,
  workoutPlanId = null,
  nutritionPlanId = null,
}) {
  const id = Number(memberId);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const me = await getSessionCoach();
  if (!me) notFound();
  if (!(await coachCanAccessMember(me.coachId, id))) notFound();

  const now = new Date();
  // فقط برنامه‌ای که متعلق به همین مربی است (برنامه‌ی خودش یا برنامه‌ی دوره‌ی کلاسِ خودش)
  const mine = { OR: [{ coachId: me.coachId }, { tuitionPeriod: coachPeriodScope(me.coachId) }] };
  const currentMine = { memberId: id, AND: [currentPlanWhere(now), mine] };

  const [member, workoutPlan, nutritionPlan] = await Promise.all([
    prisma.member.findUnique({
      where: { id },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        profileImage: true,
        level: true,
        fitnessGoal: true,
        fitnessGoalOther: true,
        physicalLimitations: true,
        medicalConditions: true,
      },
    }),
    workoutPlanId
      ? Promise.resolve(null)
      : prisma.memberWorkoutPlan.findFirst({
          where: currentMine,
          orderBy: { createdAt: "desc" },
          select: { id: true },
        }),
    nutritionPlanId
      ? Promise.resolve(null)
      : prisma.memberNutritionPlan.findFirst({
          where: currentMine,
          orderBy: { createdAt: "desc" },
          select: { id: true },
        }),
  ]);
  if (!member) notFound();

  const workoutId = workoutPlanId ?? workoutPlan?.id ?? null;
  const nutritionId = nutritionPlanId ?? nutritionPlan?.id ?? null;

  const rawPhoto = member.profileImage || null;
  const photo =
    rawPhoto && !rawPhoto.startsWith("http") && !rawPhoto.startsWith("/")
      ? `/${rawPhoto}`
      : rawPhoto;

  const fullName = `${member.firstname} ${member.lastname}`.trim();
  const level = getLevelLabel(member.level);
  const goal = getFitnessGoalText(member);
  const healthNote = [member.physicalLimitations, member.medicalConditions]
    .map((v) => (v || "").trim())
    .filter(Boolean)
    .join(" — ");

  const tabs = [
    { key: "overview", label: "خلاصه", href: `/coach/members/${id}` },
    {
      key: "workout",
      label: "برنامه تمرینی",
      href: workoutId ? `/workout-plans/member/${workoutId}` : `/workout-plans?memberId=${id}`,
    },
    {
      key: "nutrition",
      label: "برنامه غذایی",
      href: nutritionId ? `/members/${id}/nutrition?plan=${nutritionId}` : `/members/${id}/nutrition`,
    },
    { key: "body", label: "بدن و تغذیه", href: `/coach/members/${id}/body` },
  ];

  return (
    <div className="space-y-5 text-right" dir="rtl">
      <section className="ui-card p-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={photo} name={fullName} size="xl" />

          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-text-muted">پرونده‌ی شاگرد</div>
            <h1 className="mt-1 text-xl font-extrabold text-foreground">{fullName}</h1>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              {level && <Badge variant="brand">سطح: {level}</Badge>}
              {goal && <Badge variant="info">هدف: {goal}</Badge>}
            </div>
          </div>

          <Link
            href="/coach/members"
            className="text-xs font-bold text-primary-800 hover:underline"
          >
            بازگشت به شاگردهای من
          </Link>
        </div>

        {healthNote && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-xs font-semibold leading-6 text-amber-700 dark:text-amber-300">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>نکته‌ی سلامت و محدودیت: {healthNote}</span>
          </div>
        )}
      </section>

      <nav
        aria-label="بخش‌های پرونده"
        className="no-scrollbar sticky top-[68px] z-20 overflow-x-auto border-b border-border bg-background/95 backdrop-blur"
      >
        <ul className="flex min-w-max items-center gap-1">
          {tabs.map((tab) => {
            const active = tab.key === activeTab;
            return (
              <li key={tab.key}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative block px-4 py-3 text-[13px] font-bold transition-colors ${
                    active ? "text-primary-900" : "text-text-muted hover:text-foreground"
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary-800" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {activeTab === "overview" && <PlanReviewBanner memberId={id} />}

      {children}
    </div>
  );
}
