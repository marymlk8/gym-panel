import { notFound, redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth/auth";
import MemberShell from "../../components/MemberShell";
import { currentPlanWhere, coachCanAccessMemberPlan } from "@/lib/plans/activePlan";
import { getSessionCoach, coachOwnsPeriod } from "@/lib/auth/coachGuard";
import NutritionPlanEditor from "./NutritionPlanEditor";

/**
 * ویرایش برنامه‌ی غذایی «خودِ شاگرد» داخل پرونده‌ی او (هدر و تب‌ها بالای صفحه می‌مانند).
 * /members/[id]/nutrition/edit          → آخرین برنامه‌ی فعال
 * /members/[id]/nutrition/edit?plan=12  → برنامه‌ی مشخص
 *
 * امنیت واقعی در API است؛ این‌جا فقط منشی را به صفحه‌ی نمایش برمی‌گردانیم.
 */
export default async function MemberNutritionEditPage({ params, searchParams }) {
  const { id } = await params;
  const query = (await searchParams) || {};

  const memberId = Number(id);
  if (!Number.isInteger(memberId) || memberId <= 0) notFound();

  const session = await auth();
  const role = session?.user?.role;
  if (role !== "ADMIN" && role !== "COACH") redirect(`/members/${memberId}/nutrition`);

  const requested = Number(query.plan);
  const now = new Date();
  const plan = await prisma.memberNutritionPlan.findFirst({
    where:
      Number.isInteger(requested) && requested > 0
        ? { id: requested, memberId }
        : { memberId, ...currentPlanWhere(now) },
    orderBy: { createdAt: "desc" },
    select: { id: true, coachId: true, tuitionPeriodId: true },
  });

  // مربی فقط برنامه‌ی خودش را ویرایش می‌کند (API هم همین را چک می‌کند).
  if (plan && role === "COACH") {
    const me = await getSessionCoach();
    if (!me || !(await coachCanAccessMemberPlan(me.coachId, plan, coachOwnsPeriod))) notFound();
  }

  return (
    <MemberShell memberId={memberId} activeTab="nutrition" nutritionPlanId={plan?.id ?? null}>
      {plan ? (
        <NutritionPlanEditor planId={plan.id} memberId={memberId} />
      ) : (
        <div className="ui-card px-5 py-12 text-center text-sm font-bold text-foreground">
          برنامه‌ی غذایی‌ای برای ویرایش وجود ندارد.
        </div>
      )}
    </MemberShell>
  );
}
