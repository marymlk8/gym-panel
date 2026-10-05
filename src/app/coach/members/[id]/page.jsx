import Link from "next/link";
import { notFound } from "next/navigation";
import { Dumbbell, Salad, CalendarCheck, Ruler, Gift } from "lucide-react";

import prisma from "@/lib/prisma";
import { Badge, Card, SectionHeader } from "@/components/ui";
import CoachMemberShell from "@/app/members/[id]/components/CoachMemberShell";
import EnergyBalanceSection from "@/components/member/EnergyBalanceSection";
import { getSessionCoach, coachCanAccessMember, coachPeriodScope } from "@/lib/auth/coachGuard";
import { currentPlanWhere } from "@/lib/plans/activePlan";
import { PLAN_TYPES, purchaseInclude, serializePurchase } from "@/lib/planPurchases";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

export const dynamic = "force-dynamic";

const STATUS_LABELS = {
  PRESENT: "حاضر",
  ABSENT: "غایب",
  EXCUSED: "موجه",
  CANCELLED: "لغو",
};

function Stat({ label, value, unit }) {
  return (
    <div className="rounded-2xl border border-border bg-surface-muted/60 px-4 py-3">
      <div className="text-[10px] font-bold text-text-muted">{label}</div>
      <div className="mt-1 text-lg font-extrabold text-foreground">
        {value ?? "—"} {value != null && unit && <span className="text-[10px] font-bold text-text-muted">{unit}</span>}
      </div>
    </div>
  );
}

export default async function CoachMemberPage({ params }) {
  const { id: rawId } = await params;
  const memberId = Number(rawId);
  if (!Number.isInteger(memberId) || memberId <= 0) notFound();

  const me = await getSessionCoach();
  if (!me) notFound();
  if (!(await coachCanAccessMember(me.coachId, memberId))) notFound();

  const now = new Date();
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const mine = { OR: [{ coachId: me.coachId }, { tuitionPeriod: coachPeriodScope(me.coachId) }] };
  const currentMine = { memberId, AND: [currentPlanWhere(now), mine] };

  const [periods, workoutPlan, nutritionPlan, measurement, attendanceGroups, purchaseRows] =
    await Promise.all([
      prisma.tuitionPeriod.findMany({
        where: { memberId, ...coachPeriodScope(me.coachId) },
        orderBy: { startDate: "desc" },
        take: 4,
        select: {
          id: true,
          startDate: true,
          endDate: true,
          totalSessions: true,
          usedSessions: true,
          isActive: true,
          class: { select: { id: true, title: true } },
        },
      }),
      prisma.memberWorkoutPlan.findFirst({
        where: currentMine,
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, goal: true },
      }),
      prisma.memberNutritionPlan.findFirst({
        where: currentMine,
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, targetCalories: true },
      }),
      prisma.memberBodyMeasurement.findFirst({
        where: { memberId, tuitionPeriod: coachPeriodScope(me.coachId) },
        orderBy: { createdAt: "desc" },
        select: { id: true, createdAt: true, weight: true, bodyFat: true, muscleMass: true, bmi: true },
      }),
      prisma.attendance.groupBy({
        by: ["status"],
        where: { memberId, class: { coachId: me.coachId }, date: { gte: since } },
        _count: { _all: true },
      }),
      prisma.tuitionItem.findMany({
        where: {
          type: { in: PLAN_TYPES },
          tuition: { memberId, coachId: me.coachId, classId: null, deletedAt: null },
        },
        include: purchaseInclude,
      }),
    ]);

  const n = formatPersianNumber;
  const awaitingPurchases = purchaseRows
    .map(serializePurchase)
    .filter((p) => p.status === "AWAITING_ASSIGNMENT");
  const attendance = Object.fromEntries(attendanceGroups.map((g) => [g.status, g._count._all]));

  return (
    <CoachMemberShell
      memberId={memberId}
      activeTab="overview"
      workoutPlanId={workoutPlan?.id ?? null}
      nutritionPlanId={nutritionPlan?.id ?? null}
    >
      {awaitingPurchases.length > 0 && (
        <Link
          href="/coach/plan-purchases"
          className="flex items-center gap-3 rounded-2xl border border-primary-800/20 bg-primary-50 px-4 py-3 text-sm font-bold text-primary-900 hover:bg-primary-100"
        >
          <Gift size={18} />
          {n(awaitingPurchases.length)} برنامه‌ی خریداری‌شده برای این شاگرد منتظر اختصاص شماست.
        </Link>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionHeader eyebrow="PLANS" title="برنامه‌های جاری" />
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border p-4">
              <div className="flex items-center gap-3">
                <Dumbbell size={18} className="text-primary-800" />
                <div>
                  <div className="text-[11px] font-bold text-text-muted">برنامه تمرینی</div>
                  <div className="text-sm font-extrabold">{workoutPlan?.title || "برنامه‌ای اختصاص داده نشده"}</div>
                </div>
              </div>
              <Link
                href={workoutPlan ? `/workout-plans/member/${workoutPlan.id}` : `/workout-plans?memberId=${memberId}`}
                className="text-xs font-bold text-primary-800 hover:underline"
              >
                {workoutPlan ? "مشاهده و ویرایش" : "اختصاص برنامه"}
              </Link>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border p-4">
              <div className="flex items-center gap-3">
                <Salad size={18} className="text-primary-800" />
                <div>
                  <div className="text-[11px] font-bold text-text-muted">برنامه غذایی</div>
                  <div className="text-sm font-extrabold">{nutritionPlan?.title || "برنامه‌ای اختصاص داده نشده"}</div>
                  {nutritionPlan?.targetCalories ? (
                    <div className="text-[11px] font-semibold text-text-muted">هدف: {n(nutritionPlan.targetCalories)} کالری</div>
                  ) : null}
                </div>
              </div>
              <Link
                href={nutritionPlan ? `/members/${memberId}/nutrition?plan=${nutritionPlan.id}` : `/nutrition-plans?memberId=${memberId}`}
                className="text-xs font-bold text-primary-800 hover:underline"
              >
                {nutritionPlan ? "مشاهده" : "اختصاص برنامه"}
              </Link>
            </div>
          </div>
        </Card>

        <Card>
          <SectionHeader eyebrow="ATTENDANCE" title="حضور ۳۰ روز اخیر" />
          <div className="flex items-center gap-2 pb-3 text-xs font-bold text-text-muted">
            <CalendarCheck size={15} /> فقط جلسه‌های کلاس‌های شما
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Object.entries(STATUS_LABELS).map(([key, label]) => (
              <Stat key={key} label={label} value={n(attendance[key] ?? 0)} />
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeader eyebrow="PERIODS" title="دوره‌های شهریه" />
        {periods.length === 0 ? (
          <p className="py-6 text-center text-sm font-bold text-text-muted">دوره‌ای ثبت نشده است.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {periods.map((p) => {
              const live = p.isActive && p.endDate >= now;
              return (
                <div key={p.id} className="rounded-2xl border border-border p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-extrabold">{p.class?.title || "برنامه مستقل (بدون کلاس)"}</div>
                    <Badge variant={live ? "success" : "neutral"}>{live ? "فعال" : "پایان‌یافته"}</Badge>
                  </div>
                  <div className="mt-2 text-xs font-semibold text-text-muted">
                    {formatPersianDate(p.startDate)} تا {formatPersianDate(p.endDate)}
                  </div>
                  <div className="mt-1 text-xs font-bold">
                    جلسه: {n(p.usedSessions)} از {n(p.totalSessions)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <SectionHeader eyebrow="BODY" title="آخرین اندازه‌گیری بدن" />
        {measurement ? (
          <>
            <div className="mb-3 flex items-center gap-2 text-xs font-bold text-text-muted">
              <Ruler size={15} /> {formatPersianDate(measurement.createdAt)}
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="وزن" value={measurement.weight != null ? n(measurement.weight) : null} unit="kg" />
              <Stat label="BMI" value={measurement.bmi != null ? n(Math.round(measurement.bmi * 10) / 10) : null} />
              <Stat label="چربی بدن" value={measurement.bodyFat != null ? n(measurement.bodyFat) : null} unit="%" />
              <Stat label="عضله" value={measurement.muscleMass != null ? n(measurement.muscleMass) : null} unit="kg" />
            </div>
          </>
        ) : (
          <p className="py-6 text-center text-sm font-bold text-text-muted">هنوز اندازه‌گیری‌ای ثبت نشده است.</p>
        )}
        <div className="mt-4">
          <Link href={`/coach/body-measurements?memberId=${memberId}`} className="text-xs font-bold text-primary-800 hover:underline">
            مشاهده و ثبت اندازه‌گیری
          </Link>
        </div>
      </Card>

      <EnergyBalanceSection memberId={memberId} />
    </CoachMemberShell>
  );
}
