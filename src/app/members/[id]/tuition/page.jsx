import prisma from "@/lib/prisma";
import MemberShell from "../components/MemberShell";
import TuitionList from "../components/TuitionList";
import GracePaymentCard from "../components/GracePaymentCard";
import InstallmentCard from "../components/InstallmentCard";
import { auth } from "@/lib/auth/auth";

export default async function TuitionPage({ params }) {
  const { id } = await params;
  const memberId = Number(id);

  const session = await auth();
  const canGrant = session?.user?.role === "ADMIN";

  const [tuitions, periods, enrollments, installmentPlans] = Number.isInteger(memberId)
    ? await Promise.all([
        prisma.tuition.findMany({
          where: { memberId, deletedAt: null },
          orderBy: { paidAt: "desc" },
          include: {
            class: true,
            coach: true,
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
        // تعداد تمدیدهای هر دوره برای اعمال سقف «یک بار» در UI
        prisma.tuitionPeriod.findMany({ where: { memberId }, include: { _count: { select: { extensions: true } } } }),
        prisma.enrollment.findMany({
          where: { memberId, isActive: true, class: { isActive: true } },
          select: { class: { select: { id: true, title: true } } },
        }),
        // قسط دومِ پرداخت‌نشده‌ی این شاگرد
        prisma.tuitionInstallmentPlan.findMany({
          where: { memberId, status: "ACTIVE" },
          orderBy: { dueDate: "asc" },
          include: { class: { select: { id: true, title: true } } },
        }),
      ])
    : [[], [], [], []];

  const plainTuitions = tuitions.map((t) => ({
    id: t.id,
    classId: t.classId,
    amount: Number(t.amount) || 0,
    discountAmount: Number(t.discountAmount) || 0,
    paymentMethod: t.paymentMethod,
    installmentNo: t.installmentNo ?? null,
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
    coach: t.coach ? { firstname: t.coach.firstname, lastname: t.coach.lastname } : null,
  }));

  const plainPeriods = periods.map((p) => ({
  id: p.id,
  tuitionId: p.tuitionId,
  classId: p.classId,
  isActive: p.isActive,
  graceUntil: p.graceUntil ? p.graceUntil.toISOString() : null,
  startDate: p.startDate ? p.startDate.toISOString() : null,
  endDate: p.endDate ? p.endDate.toISOString() : null,
  usedSessions: p.usedSessions,
  totalSessions: p.totalSessions,
  extensionCount: p._count?.extensions ?? 0,
}));

  return (
    <MemberShell memberId={memberId} activeTab="finance">
      <InstallmentCard
        plans={installmentPlans.map((p) => ({
          id: p.id,
          classTitle: p.class?.title || "بدون کلاس",
          secondAmount: Number(p.secondAmount) || 0,
          totalAmount: Number(p.totalAmount) || 0,
          dueDate: p.dueDate.toISOString(),
        }))}
      />
      <GracePaymentCard
        memberId={memberId}
        classes={enrollments.map((e) => e.class).filter(Boolean)}
        periods={plainPeriods}
        canGrant={canGrant}
      />
      <TuitionList tuitions={plainTuitions} tuitionPeriods={plainPeriods} />
    </MemberShell>
  );
}
