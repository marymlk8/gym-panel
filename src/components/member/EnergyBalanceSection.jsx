"use client";

import { useEffect, useState } from "react";
import { Activity, AlertTriangle, CheckCircle2, Flame, Scale } from "lucide-react";
import { formatPersianNumber } from "@/lib/formatters";

function Metric({ label, value, unit }) {
  return <div className="rounded-2xl border border-neutral-100 bg-neutral-50/70 px-4 py-3"><div className="text-[10px] font-bold text-neutral-400">{label}</div><div className="mt-1 text-lg font-extrabold text-neutral-900">{value ?? "—"} <span className="text-[10px] font-bold text-neutral-400">{unit || ""}</span></div></div>;
}

export default function EnergyBalanceSection({ memberId, enabled = true }) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const n = formatPersianNumber;

  useEffect(() => {
    if (!enabled || !memberId) return;
    let cancelled = false;
    fetch(`/api/members/${memberId}/energy-balance`, { cache: "no-store" })
      .then(async (res) => { const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.error || "خطا در دریافت تحلیل."); return data; })
      .then((data) => { if (!cancelled) setState({ loading: false, data, error: null }); })
      .catch((error) => { if (!cancelled) setState({ loading: false, data: null, error: error.message }); });
    return () => { cancelled = true; };
  }, [enabled, memberId]);

  if (!enabled) return null;
  if (state.loading) return <section className="ui-card p-5"><div className="text-xs font-bold text-neutral-400">در حال محاسبه تعادل انرژی…</div></section>;
  if (state.error) return <section className="ui-card p-5"><div className="text-xs font-bold text-danger-700">{state.error}</div></section>;
  if (!state.data?.nutrition || !state.data?.workout) return null;

  const { member, nutrition, workout, balance } = state.data;
  const status = balance.status;
  const statusMeta = status === "ALIGNED" ? { label: "هم‌راستا", cls: "bg-success-50 text-success-700", icon: <CheckCircle2 size={15} /> } : { label: "نیازمند بازبینی", cls: "bg-warning-50 text-warning-700", icon: <AlertTriangle size={15} /> };
  const trend = balance.weightTrend;

  return (
    <section className="ui-card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700"><Activity size={18} /></span>
          <div><h2 className="t-section-title">تحلیل تعادل انرژی</h2><p className="text-[11px] font-medium text-neutral-400">مقایسه مستقل وضعیت بدن، دریافت غذایی و بار تمرینی</p></div>
        </div>
        <span className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-extrabold ${statusMeta.cls}`}>{statusMeta.icon}{statusMeta.label}</span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="BMI فعلی" value={member.bmi != null ? n(member.bmi) : null} />
        <Metric label="کالری هدف" value={nutrition.targetCalories != null ? n(nutrition.targetCalories) : null} unit="kcal" />
        <Metric label="دریافت برنامه" value={nutrition.dailyAverageCalories != null ? n(Math.round(nutrition.dailyAverageCalories)) : null} unit="kcal/day" />
        <Metric label="تمرین هفتگی" value={workout.estimate?.weeklyKcal?.mid != null ? n(workout.estimate.weeklyKcal.mid) : null} unit="kcal" />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-neutral-100 bg-white p-4"><div className="flex items-center gap-2 text-[11px] font-extrabold text-neutral-700"><UtensilsIcon /> دریافت در برابر هدف</div><p className="mt-2 text-xs font-bold leading-6 text-neutral-500">{balance.intakeGap == null ? "هدف یا کالری برنامه کامل نیست." : balance.intakeGap === 0 ? "دریافت روزانه دقیقاً با هدف ثبت‌شده برابر است." : `${n(Math.abs(balance.intakeGap))} کیلوکالری ${balance.intakeGap < 0 ? "کمتر" : "بیشتر"} از هدف ثبت‌شده در برنامه غذایی است.`}</p></div>
        <div className="rounded-2xl border border-neutral-100 bg-white p-4"><div className="flex items-center gap-2 text-[11px] font-extrabold text-neutral-700"><Flame size={14} /> بار تمرینی</div><p className="mt-2 text-xs font-bold leading-6 text-neutral-500">{workout.estimate?.sessionsPerWeek ? `${n(workout.estimate.sessionsPerWeek)} جلسه در هفته، حدود ${n(workout.estimate.weeklyKcalLow)} تا ${n(workout.estimate.weeklyKcalHigh)} کیلوکالری در هفته.` : "داده کافی برای برآورد تمرین وجود ندارد."}</p></div>
      </div>

      {trend && <div className="mt-3 flex items-center gap-2 rounded-2xl bg-neutral-50 px-4 py-3 text-[11px] font-bold text-neutral-600"><Scale size={15} /> روند وزن: {trend.weekly > 0 ? "+" : ""}{n(trend.weekly)} کیلوگرم در هفته بر اساس دو اندازه‌گیری اخیر.</div>}
      {balance.warnings?.length > 0 && <div className="mt-3 space-y-1 rounded-2xl bg-warning-50 px-4 py-3 text-[10px] font-bold leading-5 text-warning-800">{balance.warnings.map((warning) => <div key={warning}>• {warning}</div>)}</div>}
      <p className="mt-3 text-[10px] font-medium leading-5 text-neutral-400">این بخش ابزار تحلیلی است؛ کالری تمرین تقریبی است و چون سطح فعالیت در محاسبه هدف کالری لحاظ می‌شود، برای جلوگیری از دوباره‌شماری به‌صورت جداگانه نمایش داده شده است.</p>
    </section>
  );
}

function UtensilsIcon() { return <span aria-hidden="true">🍽️</span>; }
