import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import MemberShell from "@/app/members/[id]/components/MemberShell";
import WorkoutPlanEditor from "./WorkoutPlanEditor";
import { auth } from "@/lib/auth/auth";
import { coachCanAccessMemberPlan } from "@/lib/plans/activePlan";
import { getSessionCoach, coachOwnsPeriod } from "@/lib/auth/coachGuard";

/**
 * پرونده‌ی برنامه‌ی تمرینی اختصاصی شاگرد.
 * id در این مسیر شناسه‌ی MemberWorkoutPlan است؛ هدر و تب‌ها با memberId واقعی
 * همان برنامه از طریق MemberShell نمایش داده می‌شوند.
 */
export default async function MemberWorkoutPlanPage({ params }) {
  const { id } = await params;
  const planId = Number(id);
  if (!Number.isInteger(planId) || planId <= 0) notFound();

  const plan = await prisma.memberWorkoutPlan.findUnique({
    where: { id: planId },
    select: { id: true, memberId: true, coachId: true, tuitionPeriodId: true },
  });
  if (!plan) notFound();

  // مربی فقط برنامه‌ی خودش را باز می‌کند (برنامه‌ی خودش یا دوره‌ی کلاسِ خودش).
  const session = await auth();
  if (session?.user?.role === "COACH") {
    const me = await getSessionCoach();
    if (!me || !(await coachCanAccessMemberPlan(me.coachId, plan, coachOwnsPeriod))) notFound();
  }

  return (
    <MemberShell memberId={plan.memberId} activeTab="workout" workoutPlanId={plan.id}>
      <WorkoutPlanEditor planId={plan.id} />
    </MemberShell>
  );
}
