import { notFound } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { coachCanAccessMemberPlan } from "@/lib/plans/activePlan";
import { getSessionCoach, coachOwnsPeriod } from "@/lib/auth/coachGuard";
import NutritionPrintSheet from "@/components/nutrition/NutritionPrintSheet";
import {
  findMemberPlan,
  toPlain,
  withTotals,
} from "@/lib/nutrition/memberNutritionPlan";

/**
 * چاپ برنامه‌ی غذایی «خودِ شاگرد» (نه قالب).
 * /members/[id]/nutrition/print            → آخرین برنامه‌ی فعال
 * /members/[id]/nutrition/print?plan=12    → برنامه‌ی مشخص
 */
export default async function MemberNutritionPrintPage({ params, searchParams }) {
  const { id } = await params;
  const query = (await searchParams) || {};

  const memberId = Number(id);
  if (!Number.isInteger(memberId) || memberId <= 0) notFound();

  const planId = Number(query.plan);
  const plan = await findMemberPlan(
    memberId,
    Number.isInteger(planId) && planId > 0 ? planId : null
  );
  if (!plan) notFound();

  const session = await auth();
  if (session?.user?.role === "COACH") {
    const me = await getSessionCoach();
    if (!me || !(await coachCanAccessMemberPlan(me.coachId, plan, coachOwnsPeriod))) notFound();
  }

  return (
    <NutritionPrintSheet
      plan={toPlain(withTotals(plan))}
      backHref={`/members/${memberId}/nutrition`}
    />
  );
}
