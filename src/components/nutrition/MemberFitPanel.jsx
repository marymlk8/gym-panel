"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Target } from "lucide-react";
import {
  ACTIVITY_LEVELS,
  GOAL_OPTIONS,
  calcPlan,
  resolveCalcBasis,
} from "@/lib/nutrition/bodyCalculator";
import { LEVEL_LABELS, comparePlanToProfile } from "@/lib/nutrition/planFit";
import { toPersianDigits } from "@/lib/formatters";

const fa = (n, digits = 0) =>
  n == null || Number.isNaN(n)
    ? "—"
    : Number(n).toLocaleString("fa-IR", { maximumFractionDigits: digits });

const selectClass = "ui-field h-10 w-full px-3 text-sm";

const STATUS_STYLE = {
  ok: "text-emerald-600",
  low: "text-amber-600",
  high: "text-amber-600",
  none: "text-neutral-400",
};

const VERDICT_STYLE = {
  ok: "bg-success-50 text-success-800",
  intensity: "bg-warning-50 text-warning-800",
  mismatch: "bg-warning-50 text-warning-800",
};

/**
 * مقایسه‌ی «همه‌ی خروجی‌های محاسبه‌گر» (کالری، پروتئین، کربوهیدرات، چربی، فیبر + سطحِ متناسب با هدف)
 * با «میانگین روزانه‌ی برنامه‌ی غذایی». شاگرد از بیرون داده می‌شود (memberId)؛ انتخاب شاگرد وجود ندارد.
 *
 * مبنای محاسبه (سطح فعالیت و هدف): اول آخرین ثبتِ محاسبه‌گر در پرونده‌ی شاگرد، بعد پیشنهاد خودکار.
 *
 * props:
 *  - dailyAverage:  { calories, protein, carbs, fat, fiber }
 *  - lockBasis:     انتخاب هدف/فعالیت پنهان می‌شود و به محاسبه‌گر پرونده ارجاع می‌دهد (تا دو مبنای متفاوت نداشته باشیم)
 *  - onUseTargets:  اختیاری؛ فقط فیلدهای فرم بیرونی را پر می‌کند (صفحه‌ی اختصاص)
 *  - applyToPlan:   اختیاری؛ دکمه‌ی ثبت هدف روی برنامه‌ی فعال شاگرد (فقط ادمین/مربی؛ با canApply)
 *  همه‌ی اعمال دستی‌اند؛ هیچ چیز خودکار تغییر نمی‌کند.
 */
export default function MemberFitPanel({
  memberId,
  dailyAverage,
  lockBasis = false,
  onUseTargets,
  applyToPlan = false,
  canApply = false,
}) {
  const router = useRouter();
  const { data: session } = useSession();
  // مربی به صفحه‌ی ادمین دسترسی ندارد؛ صفحه‌ی بدن و تغذیه‌ی خودش را می‌گیرد
  const bodyHref = session?.user?.role === "COACH" ? `/coach/members/${memberId}/body` : `/members/${memberId}?tab=body`;
  const [loaded, setLoaded] = useState(null); // { memberId, data } | { memberId, error }
  const [activity, setActivity] = useState("LIGHT");
  const [goal, setGoal] = useState("MAINTAIN");
  const [basisFrom, setBasisFrom] = useState("auto"); // "saved" | "auto"
  const [applied, setApplied] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!memberId) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/nutrition-plans/calc-profile?memberId=${memberId}`, { cache: "no-store" });
        if (res.status === 401 || res.status === 403) {
          if (!cancelled) setHidden(true);
          return;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "دریافت اطلاعات شاگرد انجام نشد.");
        if (cancelled) return;

        const basis = resolveCalcBasis(data.profile, data.saved);

        setLoaded({ memberId: String(memberId), data });
        setActivity(basis.activity);
        setGoal(basis.goal);
        setBasisFrom(basis.from);
        setApplied(null);
      } catch (err) {
        if (!cancelled) setLoaded({ memberId: String(memberId), error: err?.message || "خطا در دریافت اطلاعات شاگرد." });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [memberId]);

  const current = memberId && loaded?.memberId === String(memberId) ? loaded : null;
  const profile = current?.data?.profile ?? null;

  const result = useMemo(() => {
    if (!profile) return null;
    return calcPlan({
      sex: profile.sex || null,
      weightKg: profile.weightKg,
      heightCm: profile.heightCm,
      age: profile.age,
      bodyFat: profile.bodyFat,
      activity,
      goal,
    });
  }, [profile, activity, goal]);

  const fit = useMemo(() => comparePlanToProfile({ dailyAverage, result }), [dailyAverage, result]);

  if (hidden || !memberId) return null;

  const missing = [];
  if (profile) {
    if (!profile.sex) missing.push("جنسیت");
    if (profile.weightKg == null) missing.push("وزن");
    if (profile.heightCm == null) missing.push("قد");
    if (profile.age == null) missing.push("سن");
  }

  const complete = result?.tdee != null;
  const loading = !current;
  const activityLabel = ACTIVITY_LEVELS.find((a) => a.value === activity)?.label;
  const goalLabel = GOAL_OPTIONS.find((g) => g.value === goal)?.label;

  function changeBasis(setter) {
    return (e) => {
      setter(e.target.value);
      setBasisFrom("auto");
      setApplied(null);
    };
  }

  function useTargets() {
    if (!complete || !onUseTargets) return;
    onUseTargets({
      targetCalories: result.target,
      targetProtein: result.macros.protein,
      targetCarbs: result.macros.carbs,
      targetFat: result.macros.fat,
    });
    setApplied({ ok: true, text: "در فیلدهای هدف پر شد؛ پیش از ثبت می‌توانید ویرایش کنید." });
  }

  async function saveToPlan() {
    if (!complete || busy) return;
    setBusy(true);
    setApplied(null);
    try {
      const res = await fetch(`/api/members/${memberId}/nutrition-target`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetCalories: result.target,
          targetProtein: result.macros.protein,
          targetCarbs: result.macros.carbs,
          targetFat: result.macros.fat,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "ثبت انجام نشد.");
      setApplied({ ok: true, text: "هدف روی برنامه‌ی غذایی شاگرد ثبت شد." });
      router.refresh();
    } catch (e) {
      setApplied({ ok: false, text: e.message || "ثبت انجام نشد." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm md:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Target size={18} className="text-emerald-700" />
        <h2 className="text-sm font-extrabold text-neutral-900">تناسب برنامه با محاسبه‌ی بدنی شاگرد</h2>
        {current?.data?.member?.name ? (
          <span className="text-xs font-bold text-neutral-500">— {current.data.member.name}</span>
        ) : null}
      </div>

      {loading && <p className="text-xs font-bold text-neutral-500">در حال دریافت اطلاعات شاگرد...</p>}
      {current?.error && <p className="text-xs font-bold text-red-600">{current.error}</p>}

      {profile && !lockBasis && (
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-extrabold text-neutral-600">هدف</span>
            <select className={selectClass} value={goal} onChange={changeBasis(setGoal)}>
              {GOAL_OPTIONS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-extrabold text-neutral-600">سطح فعالیت</span>
            <select className={selectClass} value={activity} onChange={changeBasis(setActivity)}>
              {ACTIVITY_LEVELS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {profile && (
        <p className="text-[11px] font-medium text-neutral-500">
          مبنای محاسبه: هدف «{goalLabel}»، سطح فعالیت «{activityLabel}»
          {basisFrom === "saved" ? " (از آخرین ثبت محاسبه‌گر در پرونده)" : ` (پیشنهاد خودکار از ${profile.activitySource === "workout" ? "جلسات برنامه‌ی تمرینی" : "برنامه‌ی کلاس‌ها"} و هدف ورزشی)`}.
          {lockBasis && (
            <>
              {" "}
              برای تغییر، در{" "}
              <Link href={bodyHref} className="font-bold text-primary-700 underline underline-offset-2">
                تب «بدن و تغذیه»
              </Link>{" "}
              محاسبه‌گر را تنظیم و ثبت کنید.
            </>
          )}
        </p>
      )}

      {profile && missing.length > 0 && (
        <p className="text-xs font-bold text-amber-700">برای محاسبه این اطلاعات شاگرد ثبت نشده است: {missing.join("، ")}.</p>
      )}

      {profile?.hasMedicalFlags && (
        <p className="text-xs font-bold text-amber-700">
          برای این شاگرد سابقه یا داروی پزشکی ثبت شده؛ عدد را با نظر متخصص تنظیم کنید.
        </p>
      )}

      {complete && fit && (
        <>
          {/* سطح برنامه در برابر سطحی که محاسبه‌گر برای هدف شاگرد در نظر گرفته */}
          {fit.level && (
            <div className={`rounded-xl p-3 ${VERDICT_STYLE[fit.level.verdict]}`}>
              <p className="text-[11px] font-extrabold">سطح برنامه در برابر هدف شاگرد</p>
              <div className="mt-1.5 grid gap-2 text-[11px] font-bold md:grid-cols-2">
                <div>
                  سطح برنامه: {LEVEL_LABELS[fit.level.planLevel]}{" "}
                  <span dir="ltr">({fit.level.planPct > 0 ? "+" : fit.level.planPct < 0 ? "−" : ""}{fa(Math.abs(fit.level.planPct), 1)}٪)</span>
                </div>
                <div>
                  سطح مناسب هدف «{fit.level.goalLabel}»: {LEVEL_LABELS[fit.level.expectedLevel]}{" "}
                  <span dir="ltr">({fit.level.expectedPct > 0 ? "+" : fit.level.expectedPct < 0 ? "−" : ""}{fa(Math.abs(fit.level.expectedPct), 1)}٪)</span>
                </div>
              </div>
              <p className="mt-1 text-[10px] font-medium opacity-80">درصدها نسبت به نیاز نگه‌دارنده (TDEE = {fa(result.tdee)} kcal) هستند.</p>
              {fit.level.verdict === "ok" && <p className="mt-1 text-[11px] font-bold">سطح برنامه با هدف شاگرد هم‌خوان است.</p>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {fit.rows.map((row) => (
              <div key={row.key} className="ui-card p-3 text-center">
                <div className="text-[11px] font-bold text-neutral-500">
                  {row.label} ({row.unit})
                </div>
                <div className="mt-1 text-lg font-extrabold text-emerald-700">هدف: {fa(row.target)}</div>
                <div className="mt-0.5 text-[11px] font-bold text-neutral-500">
                  میانگین برنامه: {row.avg != null ? fa(row.avg) : "—"}
                </div>
                {row.diff != null && (
                  <div className={`mt-1 text-[11px] font-extrabold ${STATUS_STYLE[row.status]}`} dir="ltr">
                    {row.diff > 0 ? "+" : row.diff < 0 ? "−" : ""}
                    {fa(Math.abs(row.diff))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {fit.suggestions.length > 0 && (
            <div className="space-y-1.5 rounded-xl bg-warning-50 p-3">
              <p className="text-[11px] font-extrabold text-warning-800">پیشنهاد (خودکار اعمال نمی‌شود)</p>
              {fit.suggestions.map((s) => (
                <p key={s.key} className="text-[11px] font-bold leading-6 text-warning-800">
                  {toPersianDigits(s.text)}
                </p>
              ))}
            </div>
          )}

          {fit.allOk && (
            <p className="text-[11px] font-bold text-emerald-700">کالری، ماکروها و فیبر برنامه با محاسبه‌ی این شاگرد هم‌خوان است.</p>
          )}

          {(result.warnings || []).map((w) => (
            <p key={w} className="text-[11px] font-bold text-amber-700">
              {w}
            </p>
          ))}

          <p className="text-[11px] font-medium text-neutral-500">
            این اعداد برآورد هستند و تا وقتی دکمه‌ای را نزنید چیزی در برنامه یا پرونده‌ی شاگرد ذخیره نمی‌شود.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {onUseTargets && (
              <button type="button" onClick={useTargets} className="ui-btn ui-btn-primary inline-flex h-10 items-center px-4 text-xs">
                استفاده از این اعداد به‌عنوان هدف برنامه
              </button>
            )}
            {applyToPlan && canApply && (
              <button
                type="button"
                onClick={saveToPlan}
                disabled={busy}
                className="ui-btn ui-btn-primary inline-flex h-10 items-center px-4 text-xs disabled:opacity-60"
              >
                {busy ? "در حال ثبت..." : "ثبت این اعداد به‌عنوان هدف برنامه‌ی شاگرد"}
              </button>
            )}
            {applied && (
              <span className={`text-xs font-bold ${applied.ok ? "text-emerald-700" : "text-red-600"}`}>{applied.text}</span>
            )}
          </div>
        </>
      )}
    </section>
  );
}
