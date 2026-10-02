"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Calculator, Check } from "lucide-react";
import {
  ACTIVITY_LEVELS,
  GOAL_OPTIONS,
  SEX_OPTIONS,
  bmiCategory,
  calcPlan,
  defaultGoalFor,
} from "@/lib/nutrition/bodyCalculator";

function normalizeDigits(value) {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/٫/g, ".")
    .trim();
}

function toNum(value) {
  const s = normalizeDigits(value);
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const fa = (n) => (n == null ? "—" : Number(n).toLocaleString("fa-IR"));
const str = (v) => (v == null ? "" : String(v));

const inputClass =
  "h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-emerald-500";

const EMPTY = { sex: "", weightKg: "", heightCm: "", age: "", bodyFat: "", activity: "LIGHT", goal: "MAINTAIN" };

function Labeled({ label, children }) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-extrabold text-neutral-600">{label}</span>
      {children}
    </label>
  );
}

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-3">
      <div className="text-[11px] font-bold text-neutral-500">{label}</div>
      <div className="mt-1 text-lg font-extrabold">{value}</div>
      {sub ? <div className="mt-0.5 text-[11px] font-bold text-neutral-400">{sub}</div> : null}
    </div>
  );
}

/**
 * محاسبه‌گر کالری. خودش هیچ چیزی ذخیره نمی‌کند؛ فقط با دکمه‌ی «اعمال»،
 * onApply({ targetCalories, targetProtein, targetCarbs, targetFat, targetFiber }) را صدا می‌زند.
 */
export default function CalorieAssistant({ onApply }) {
  const [members, setMembers] = useState([]);
  const [memberId, setMemberId] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [info, setInfo] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [error, setError] = useState("");
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/nutrition-plans/calc-profile", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "دریافت فهرست شاگردها انجام نشد.");
        if (!cancelled) setMembers(data.members || []);
      } catch (err) {
        if (!cancelled) setError(err?.message || "خطا در دریافت فهرست شاگردها.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function setField(field, value) {
    setApplied(false);
    setForm((p) => ({ ...p, [field]: value }));
  }

  async function pickMember(id) {
    setMemberId(id);
    setApplied(false);
    setError("");
    setInfo(null);
    if (!id) return;

    setLoadingProfile(true);
    try {
      const res = await fetch(`/api/nutrition-plans/calc-profile?memberId=${id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "دریافت اطلاعات شاگرد انجام نشد.");
      const p = data.profile;
      setForm({
        sex: p.sex || "",
        weightKg: str(p.weightKg),
        heightCm: str(p.heightCm),
        age: str(p.age),
        bodyFat: str(p.bodyFat),
        activity: p.suggestedActivity || "LIGHT",
        goal: defaultGoalFor(p.fitnessGoal),
      });
      setInfo({
        weightSource: p.weightSource,
        weeklySessions: p.weeklySessions,
        hasActivitySuggestion: Boolean(p.suggestedActivity),
        hasMedicalFlags: p.hasMedicalFlags,
      });
    } catch (err) {
      setError(err?.message || "خطا در دریافت اطلاعات شاگرد.");
    } finally {
      setLoadingProfile(false);
    }
  }

  const result = useMemo(
    () =>
      calcPlan({
        sex: form.sex || null,
        weightKg: toNum(form.weightKg),
        heightCm: toNum(form.heightCm),
        age: toNum(form.age),
        bodyFat: toNum(form.bodyFat),
        activity: form.activity,
        goal: form.goal,
      }),
    [form]
  );

  const missing = [];
  if (!form.sex) missing.push("جنسیت");
  if (toNum(form.weightKg) == null) missing.push("وزن");
  if (toNum(form.heightCm) == null) missing.push("قد");
  if (toNum(form.age) == null) missing.push("سن");

  const complete = result?.tdee != null;
  const category = bmiCategory(result?.bmi ?? null);

  function apply() {
    if (!complete) return;
    onApply({
      targetCalories: result.target,
      targetProtein: result.macros.protein,
      targetCarbs: result.macros.carbs,
      targetFat: result.macros.fat,
      targetFiber: result.macros.fiber,
    });
    setApplied(true);
  }

  return (
    <section dir="rtl" className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2">
        <Calculator size={18} />
        <h2 className="text-sm font-extrabold">محاسبه‌گر کالری (اختیاری)</h2>
      </div>
      <p className="text-[11px] text-neutral-400">
        شاگرد را انتخاب کنید تا اطلاعاتش پر شود، یا مقادیر را دستی وارد کنید. عدد نهایی فقط یک برآورد است و مربی می‌تواند قبل از ذخیره آن را ویرایش کند.
      </p>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">{error}</div>
      ) : null}

      <Labeled label="شاگرد">
        <select className={inputClass} value={memberId} onChange={(e) => pickMember(e.target.value)}>
          <option value="">بدون انتخاب (ورود دستی)</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.firstname} {m.lastname}
            </option>
          ))}
        </select>
      </Labeled>

      {loadingProfile ? <div className="text-xs font-bold text-neutral-500">در حال دریافت اطلاعات شاگرد...</div> : null}

      {info?.hasMedicalFlags ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          برای این شاگرد شرایط پزشکی یا داروی خاص ثبت شده است. عدد پیشنهادی را قبل از استفاده با پزشک یا متخصص تغذیه هماهنگ کنید.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Labeled label="جنسیت">
          <select className={inputClass} value={form.sex} onChange={(e) => setField("sex", e.target.value)}>
            <option value="">انتخاب</option>
            {SEX_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Labeled>
        <Labeled label="وزن (kg)">
          <input className={inputClass} inputMode="decimal" value={form.weightKg} onChange={(e) => setField("weightKg", e.target.value)} />
        </Labeled>
        <Labeled label="قد (cm)">
          <input className={inputClass} inputMode="decimal" value={form.heightCm} onChange={(e) => setField("heightCm", e.target.value)} />
        </Labeled>
        <Labeled label="سن">
          <input className={inputClass} inputMode="numeric" value={form.age} onChange={(e) => setField("age", e.target.value)} />
        </Labeled>
        <Labeled label="درصد چربی (اختیاری)">
          <input className={inputClass} inputMode="decimal" value={form.bodyFat} onChange={(e) => setField("bodyFat", e.target.value)} />
        </Labeled>
        <Labeled label="سطح فعالیت">
          <select className={inputClass} value={form.activity} onChange={(e) => setField("activity", e.target.value)}>
            {ACTIVITY_LEVELS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label} — {o.hint}
              </option>
            ))}
          </select>
        </Labeled>
        <Labeled label="هدف">
          <select className={inputClass} value={form.goal} onChange={(e) => setField("goal", e.target.value)}>
            {GOAL_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Labeled>
      </div>

      {info ? (
        <div className="space-y-0.5 text-[11px] text-neutral-400">
          {info.weightSource === "measurement" ? <div>وزن از آخرین اندازه‌گیری بدن برداشته شد.</div> : null}
          {info.weightSource === "initial" ? <div>وزن از «وزن اولیه» شاگرد برداشته شد؛ ممکن است قدیمی باشد.</div> : null}
          {info.hasActivitySuggestion ? (
            <div>{fa(info.weeklySessions)} روز تمرین در هفته در برنامه کلاس‌ها دیده شد؛ سطح فعالیت بر همین اساس پیشنهاد شد.</div>
          ) : (
            <div>برنامه‌ی هفتگی پیدا نشد؛ سطح فعالیت را دستی تنظیم کنید.</div>
          )}
        </div>
      ) : null}

      {!complete ? (
        <div className="rounded-xl bg-neutral-50 p-3 text-xs font-bold text-neutral-500">
          {missing.length > 0 ? `برای محاسبه این موارد را کامل کنید: ${missing.join("، ")}.` : "اطلاعات برای محاسبه کافی نیست."}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-xl border border-neutral-200 bg-white p-3">
              <div className="text-[11px] font-bold text-neutral-500">BMI</div>
              <div className="mt-1 text-lg font-extrabold">{fa(result.bmi)}</div>
              {category ? (
                <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-extrabold ${category.tone}`}>
                  {category.label}
                </span>
              ) : null}
            </div>
            <Stat label="BMR (متابولیسم پایه)" value={`${fa(result.bmr.value)} kcal`} sub={result.bmr.formula} />
            <Stat label="TDEE (نیاز روزانه)" value={`${fa(result.tdee)} kcal`} />
            <Stat
              label={`کالری هدف — ${result.goal.label}`}
              value={`${fa(result.target)} kcal`}
              sub={result.deltaKcal === 0 ? "بدون تغییر نسبت به TDEE" : `${result.deltaKcal > 0 ? "+" : "−"}${fa(Math.abs(result.deltaKcal))} نسبت به TDEE`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="پروتئین" value={`${fa(result.macros.protein)} g`} />
            <Stat label="کربوهیدرات" value={`${fa(result.macros.carbs)} g`} />
            <Stat label="چربی" value={`${fa(result.macros.fat)} g`} />
            <Stat label="فیبر" value={`${fa(result.macros.fiber)} g`} />
          </div>

          {result.warnings.map((w) => (
            <div key={w} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {w}
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={apply}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-600 px-4 text-xs font-extrabold text-white"
            >
              اعمال روی هدف روزانه
            </button>
            {applied ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                <Check size={14} /> در فرم پر شد؛ برای ثبت، «ذخیره تغییرات» را بزنید.
              </span>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
