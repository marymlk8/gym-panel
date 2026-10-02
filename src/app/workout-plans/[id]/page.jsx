
"use client";

import { ArrowRight, Dumbbell, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  SectionHeader,
} from "@/components/ui";
import { ExerciseDayTable, DaySummaryBar } from "@/components/workout-plans/ExerciseDayView";
import { VisibilityBadge } from "@/components/plans/PlanVisibility";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS } from "@/lib/workout/muscleGroups";
import { getLinkGroupLabel } from "@/lib/workout/workoutPlanDisplay";
export default function WorkoutPlanDetailPage({ params }) {
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.resolve(params)
      .then(({ id }) =>
        fetch(`/api/workout-plans/${id}`, {
          cache: "no-store",
        })
      )
      .then(async (res) => {
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "خطا در دریافت برنامه.");
        }

        if (active) {
          setPlan(data);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [params]);

  if (loading) {
    return (
      <div
        dir="rtl"
        className="py-16 text-center text-sm font-bold text-text-muted"
      >
        در حال دریافت برنامه...
      </div>
    );
  }

  if (error) {
    return (
      <div dir="rtl" className="space-y-5">
        <Button
          href="/workout-plans"
          variant="ghost"
          icon={<ArrowRight size={17} />}
        >
          بازگشت
        </Button>

        <Alert variant="danger">{error}</Alert>
      </div>
    );
  }

  if (!plan) {
    return null;
  }

  return (
    <div dir="rtl" className="space-y-6">
      {/* Back */}
      <Button
        href="/workout-plans"
        variant="ghost"
        icon={<ArrowRight size={17} />}
      >
        بازگشت به برنامه‌ها
      </Button>

      {/* Header */}
      <div className="rounded-2xl bg-brand-900 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="text-[11px] font-bold  text-white/60">
              WORKOUT TEMPLATE
            </div>

            <h1 className="mt-2 text-2xl font-extrabold">
              {plan.title}
            </h1>

            <p className="mt-2 text-sm leading-6 text-white/70">
              {plan.description ||
                "برای این برنامه توضیحی ثبت نشده است."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              href={`/workout-plans/${plan.id}/print`}
              variant="secondary"
              icon={<Printer size={16} />}
            >
              پرینت برنامه
            </Button>

            <Button
              href={`/workout-plans/${plan.id}/assign${typeof window !== "undefined" ? window.location.search : ""}`}
              variant="primary"
            >
              اختصاص به شاگرد
            </Button>

            <VisibilityBadge visibility={plan.visibility} />

            <Badge variant="premium">
              {plan.isActive ? "فعال" : "غیرفعال"}
            </Badge>
          </div>
        </div>

        {plan.isOwner === false && (
          <div className="mt-5 rounded-xl bg-white/10 px-4 py-3 text-xs font-bold leading-6 text-white/80">
            این برنامه عمومی است و توسط{" "}
            {plan.coach
              ? `${plan.coach.firstname} ${plan.coach.lastname}`
              : "مربی دیگری"}{" "}
            ساخته شده. می‌توانید آن را برای شاگردان خودتان استفاده کنید، اما امکان ویرایش یا حذف آن را ندارید.
          </div>
        )}
      </div>

      {/* Plan Info */}
      <Card>
        <SectionHeader
          eyebrow="PLAN INFO"
          title="مشخصات برنامه"
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Info
            label="هدف"
            value={plan.goal || "—"}
          />

          <Info
            label="مربی"
            value={
              plan.coach
                ? `${plan.coach.firstname} ${plan.coach.lastname}`
                : "—"
            }
          />

          <Info
            label="تعداد روز تمرین"
            value={`${Number(plan.daysPerWeek).toLocaleString(
              "fa-IR"
            )} روز در هفته`}
          />

          <Info
            label="اختصاص به اعضا"
            value={`${Number(
              plan._count?.memberPlans ?? 0
            ).toLocaleString("fa-IR")} شاگرد`}
          />
        </div>
      </Card>

      {/* Weekly Program */}
      <Card>
        <SectionHeader
          eyebrow="WEEKLY PROGRAM"
          title="روزهای تمرینی"
          description="جزئیات کامل تمرین‌های ثبت‌شده برای هر روز برنامه."
        />

        {plan.days?.length ? (
          <div className="space-y-6">
            {plan.days.map((day) => (
              <div
                key={day.id}
                className="overflow-hidden rounded-2xl border border-border"
              >
                {/* Day Header */}
                <div className="flex items-center justify-between gap-3 bg-neutral-50 px-5 py-4">
                  <div>
                    <h2 className="text-base font-extrabold text-text">
                      روز {Number(day.dayNumber).toLocaleString("fa-IR")}
                    </h2>

                    <p className="mt-1 text-xs font-bold text-text-muted">
                      {day.exercises?.length
                        ? `${day.exercises.length.toLocaleString(
                            "fa-IR"
                          )} تمرین`
                        : "بدون تمرین"}
                    </p>
                  </div>

                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-900 text-sm font-extrabold text-white">
                    {Number(day.dayNumber).toLocaleString("fa-IR")}
                  </div>
                </div>

                {/* Day Summary */}
                {day.exercises?.length > 0 && (
                  <div className="border-b border-border bg-white px-5 py-3">
                    <DaySummaryBar exercises={day.exercises} />
                  </div>
                )}

                {/* Exercises Table (با گروه‌بندی سوپرست/دراپ‌ست/تری‌ست) */}
                <ExerciseDayTable exercises={day.exercises || []} />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-border-strong bg-neutral-50 p-8 text-center">
            <Dumbbell
              className="mx-auto mb-3 text-premium-600"
              size={30}
            />

            <p className="text-sm font-extrabold text-text">
              هنوز روزی برای این برنامه ثبت نشده است.
            </p>

            <p className="mt-2 text-xs leading-6 text-text-muted">
              روزها و تمرین‌های برنامه در زمان ساخت برنامه ثبت می‌شوند.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="rounded-2xl border border-border bg-neutral-50 p-4">
      <div className="text-[11px] font-bold text-text-muted">
        {label}
      </div>

      <div className="mt-2 text-sm font-extrabold text-text">
        {value}
      </div>
    </div>
  );
}
