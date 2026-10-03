import prisma from "@/lib/prisma";
import MemberShell from "../components/MemberShell";
import TuitionList from "../components/TuitionList";
import PlanPurchaseCard from "../components/PlanPurchaseCard";

export default async function TuitionPage({ params }) {
  const { id } = await params;
  const memberId = Number(id);

  const [tuitions, periods] = Number.isInteger(memberId)
    ? await Promise.all([
        prisma.tuition.findMany({
          where: { memberId, deletedAt: null },
          orderBy: { paidAt: "desc" },
          include: {
            class: true,
            coach: true,
            items: { select: { type: true, amount: true, planTitle: true }, orderBy: { id: "asc" } },
            discountCode: {
              select: {
                id: true,
                code: true,
                bearer: true,
                coach: { select: { id: true, firstname: true, lastname: true } },
              },
            },
          },
        }),
        prisma.tuitionPeriod.findMany({ where: { memberId } }),
      ])
    : [[], []];

  const plainTuitions = tuitions.map((t) => ({
    id: t.id,
    classId: t.classId,
    amount: Number(t.amount) || 0,
    discountAmount: Number(t.discountAmount) || 0,
    paymentMethod: t.paymentMethod,
    discountCode: t.discountCode
      ? {
          code: t.discountCode.code,
          bearer: t.discountCode.bearer,
          coach: t.discountCode.coach
            ? {
                firstname: t.discountCode.coach.firstname,
                lastname: t.discountCode.coach.lastname,
              }
            : null,
        }
      : null,
    paidAt: t.paidAt ? t.paidAt.toISOString() : null,
    class: t.class ? { id: t.class.id, title: t.class.title } : null,
    items: (t.items || []).map((item) => ({
      type: item.type,
      amount: Number(item.amount) || 0,
      planTitle: item.planTitle || null,
    })),
    coach: t.coach ? { firstname: t.coach.firstname, lastname: t.coach.lastname } : null,
  }));

  const plainPeriods = periods.map((p) => ({
  id: p.id,
  tuitionId: p.tuitionId,
  isActive: p.isActive,
  endDate: p.endDate ? p.endDate.toISOString() : null,
  usedSessions: p.usedSessions,
  totalSessions: p.totalSessions,
}));

  return (
    <MemberShell memberId={memberId} activeTab="finance">
      <PlanPurchaseCard memberId={memberId} />
      <TuitionList tuitions={plainTuitions} tuitionPeriods={plainPeriods} />
    </MemberShell>
  );
}
