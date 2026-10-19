"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Link2 } from "lucide-react";
import { ACTIVITY_LEVELS, GOAL_OPTIONS, activityFromSessions, resolveCalcBasis } from "@/lib/nutrition/bodyCalculator";
import { estimatePlan } from "@/lib/workout/energyEstimate";
import { formatPersianNumber } from "@/lib/formatters";

const activityLabel = (value) => ACTIVITY_LEVELS.find((a) => a.value === value)?.label ?? "—";

/**
 * پیوند برنامه‌ی تمرینی با بدن و تغذیه‌ی همین شاگرد (فقط اطلاع‌رسانی؛ چیزی تغییر نمی‌دهد):
 *  - هدفی که محاسبه‌گر برای شاگرد در نظر گرفته
 *  - هدف کالری برنامه‌ی غذایی فعال
 *  - مقایسه‌ی «سطح فعالیتِ متناسب با جلسات همین برنامه» با «سطح فعالیتی که محاسبه‌گر فرض کرده»
 */
export default function WorkoutBodyNutritionLink({ memberId, days = [] }) {
  const n = formatPersianNumber;
  const { data: session } = useSession();
  const [state, setState] = useState(null); // { memberId, profile, saved, nutrition } | { memberId, error }

  useEffect(() => {
    if (!memberId) return;
    let cancelled = false;

    (async () => {
      try {
        const [profileRes, balanceRes] = await Promise.all([
          fetch(`/api/nutrition-plans/calc-profile?memberId=${memberId}`, { cache: "no-store" }),
          fetch(`/api/members/${memberId}/energy-balance`, { cache: "no-store" }),
        ]);
        if (!profileRes.ok) throw new Error("profile");
        const profileData = await profileRes.json();
        const balance = balanceRes.ok ? await balanceRes.json() : null;
        if (!cancelled) {
          setState({ memberId, profile: profileData.profile, saved: profileData.saved, nutrition: balance?.nutrition ?? null });
        }
      } catch {
        if (!cancelled) setState({ memberId, error: true });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [memberId]);

  // همان قاعده‌ی کارت برآورد انرژی: روزهایی که حرکت دارند
  const sessions = useMemo(() => estimatePlan(days, null).sessionsPerWeek, [days]);

  const current = state && state.memberId === memberId && !state.error ? state : null;
  if (!current?.profile) return null;

  const basis = resolveCalcBasis(current.profile, current.saved);
  const programActivity = activityFromSessions(sessions);
  const mismatch = programActivity != null && programActivity !== basis.activity;
  const goalLabel = GOAL_OPTIONS.find((g) => g.value === basis.goal)?.label;
  const bodyHref = session?.user?.role === "COACH" ? `/coach/members/${memberId}/body` : `/members/${memberId}?tab=body`;

  return (
    <section className="ui-card space-y-3 p-5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          <Link2 size={18} />
        </span>
        <div>
          <h2 className="t-section-title">ارتباط با بدن و تغذیه‌ی این شاگرد</h2>
          <p className="text-[11px] font-medium text-neutral-400">فقط اطلاع‌رسانی است؛ چیزی خودکار تغییر نمی‌کند.</p>
        </div>
      </div>

      <div className="grid gap-3 text-xs font-bold text-neutral-700 md:grid-cols-3">
        <div className="rounded-2xl bg-neutral-50 p-3">
          <div className="text-[11px] text-neutral-400">هدف در محاسبه‌گر</div>
          <div className="mt-1">{goalLabel || "—"}</div>
          <div className="mt-0.5 text-[10px] font-medium text-neutral-400">
            {basis.from === "saved" ? "از آخرین ثبت محاسبه‌گر" : "پیشنهاد خودکار (هنوز ثبت نشده)"}
          </div>
        </div>
        <div className="rounded-2xl bg-neutral-50 p-3">
          <div className="text-[11px] text-neutral-400">هدف کالری برنامه‌ی غذایی</div>
          <div className="mt-1">
            {current.nutrition?.targetCalories != null ? `${n(current.nutrition.targetCalories)} کیلوکالری` : "ثبت نشده"}
          </div>
          {current.nutrition?.title && <div className="mt-0.5 text-[10px] font-medium text-neutral-400">{current.nutrition.title}</div>}
        </div>
        <div className="rounded-2xl bg-neutral-50 p-3">
          <div className="text-[11px] text-neutral-400">سطح فعالیت در محاسبه‌گر</div>
          <div className="mt-1">{activityLabel(basis.activity)}</div>
        </div>
      </div>

      {mismatch ? (
        <div className="rounded-2xl bg-warning-50 p-3 text-[11px] font-bold leading-6 text-warning-800">
          این برنامه {n(sessions)} جلسه در هفته دارد که با «{activityLabel(programActivity)}» متناسب است، اما محاسبه‌گر روی «
          {activityLabel(basis.activity)}» حساب می‌کند. اگر این برنامه ثابت است، سطح فعالیت را در محاسبه‌گر به‌روز کنید تا هدف کالری
          با تمرین واقعی بخواند.{" "}
          <Link href={bodyHref} className="font-extrabold underline underline-offset-2">
            رفتن به محاسبه‌گر
          </Link>
        </div>
      ) : programActivity != null ? (
        <p className="text-[11px] font-bold text-emerald-700">سطح فعالیتِ محاسبه‌گر با جلسات این برنامه هم‌خوان است.</p>
      ) : null}
    </section>
  );
}
