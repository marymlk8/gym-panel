import Link from "next/link";
import { ArrowRight, Dumbbell, Printer, Users } from "lucide-react";
import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";
import { ExerciseDayTable, DaySummaryBar } from "@/components/workout-plans/ExerciseDayView";
import { VisibilityBadge } from "@/components/plans/PlanVisibility";

export const dynamic = "force-dynamic";

export default async function WorkoutPlanDetailPage({ params }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "COACH") return <div dir="rtl" className="py-16 text-center text-sm font-bold text-danger">این بخش فقط برای حساب مربی در دسترس است.</div>;

  const coach = await prisma.coach.findFirst({ where: { user: { username: session.user.username } } });
  if (!coach) return <div dir="rtl" className="py-16 text-center text-sm font-bold text-danger">حساب کاربری به پرونده مربی متصل نشده است.</div>;

  const { id: rawId } = await params;
  const id = Number(rawId);

  const plan = await prisma.workoutPlanTemplate.findFirst({
    // برنامه‌ی خودم یا برنامه‌ی عمومیِ مربی دیگر
    where: { id, OR: [{ coachId: coach.id }, { visibility: "PUBLIC" }] },
    include: {
      _count: { select: { memberPlans: true } },
      days: {
        orderBy: { dayNumber: "asc" },
        include: {
          exercises: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              name: true,
              muscleGroup: true,
              sets: true,
              reps: true,
              load: true,
              restSeconds: true,
              notes: true,
              order: true,
              rpe: true,
              intensityPercent: true,
              linkGroup: true,
              linkType: true,
            },
          },
        },
      },
    },
  });

  if (!plan) return <div dir="rtl" className="py-16 text-center text-sm font-bold text-danger">برنامه پیدا نشد.</div>;

  const isOwner = plan.coachId === coach.id;

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex items-center gap-3"><Link href="/coach/workout-plans" className="rounded-xl border border-border p-2 text-muted-foreground hover:text-foreground"><ArrowRight size={18} /></Link><div><h1 className="text-2xl font-extrabold">{plan.title}</h1><p className="mt-1 text-sm text-muted-foreground">قالب برنامه تمرینی</p></div></div>

      <Card>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-800"><Dumbbell size={22} /></div>
            <div><h2 className="text-xl font-extrabold">{plan.title}</h2><div className="mt-1 text-sm text-muted-foreground">{plan.goal || "بدون هدف مشخص"}</div></div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button href={`/workout-plans/${plan.id}/print`} variant="secondary" icon={<Printer size={16} />}>پرینت برنامه</Button>
            {plan.isActive && (
              <Button href={`/workout-plans/${plan.id}/assign`} variant="secondary">اختصاص به شاگرد</Button>
            )}
            {isOwner && (
              <Button href={`/workout-plans/${plan.id}/edit`} variant="secondary">ویرایش برنامه</Button>
            )}
            <VisibilityBadge visibility={plan.visibility} />
            <Badge variant={plan.isActive ? "success" : "default"}>{plan.isActive ? "فعال" : "غیرفعال"}</Badge>
          </div>
        </div>
      </Card>

      <Card>
        <SectionHeader eyebrow="PLAN INFO" title="اطلاعات کلی" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Info label="هدف" value={plan.goal || "—"} />
          <Info label="تعداد روز تمرین" value={`${plan.daysPerWeek.toLocaleString("fa-IR")} روز در هفته`} />
          <Info label="تعداد اعضای استفاده‌کننده" value={plan._count.memberPlans.toLocaleString("fa-IR")} icon={<Users size={16} />} />
        </div>
        {plan.description && <div className="mt-5 rounded-2xl bg-surface-muted p-4 text-sm leading-7 text-foreground">{plan.description}</div>}
      </Card>

      <Card>
        <SectionHeader eyebrow="WEEKLY PROGRAM" title="روزهای تمرینی" description="جزئیات کامل تمرین‌های ثبت‌شده برای هر روز برنامه." />

        {plan.days?.length ? (
          <div className="space-y-6">
            {plan.days.map((day) => (
              <div key={day.id} className="overflow-hidden rounded-2xl border border-border">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-50 px-5 py-4">
                  <div>
                    <h2 className="text-base font-extrabold text-text">روز {day.dayNumber.toLocaleString("fa-IR")}</h2>
                    <p className="mt-1 text-xs font-bold text-text-muted">{day.exercises?.length ? `${day.exercises.length.toLocaleString("fa-IR")} تمرین` : "بدون تمرین"}</p>
                  </div>
                  {day.exercises?.length > 0 && <DaySummaryBar exercises={day.exercises} />}
                </div>
                <ExerciseDayTable exercises={day.exercises || []} />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border-strong bg-neutral-50 p-8 text-center">
            <Dumbbell className="mx-auto mb-3 text-premium-600" size={30} />
            <p className="text-sm font-extrabold text-text">هنوز روزی برای این برنامه ثبت نشده است.</p>
            <p className="mt-2 text-xs leading-6 text-text-muted">
              برای افزودن روزها و تمرین‌ها از دکمه‌ی «ویرایش برنامه» استفاده کنید.
            </p>
            <div className="mt-4">
              <Button href={`/workout-plans/${plan.id}/edit`} variant="secondary">افزودن روزها و تمرین‌ها</Button>
            </div>
          </div>
        )}
      </Card>

      <div><Button href="/coach/workout-plans" variant="secondary">بازگشت به برنامه‌ها</Button></div>
    </div>
  );
}

function Info({ label, value, icon }) { return <div className="rounded-2xl border border-border p-4"><div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">{icon}{label}</div><div className="mt-2 text-sm font-extrabold text-foreground">{value}</div></div>; }
