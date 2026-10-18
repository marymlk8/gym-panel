"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AlertTriangle, Flame, Ruler, Utensils } from "lucide-react";
import { formatPersianNumber, toPersianDigits } from "@/lib/formatters";
import {
  ACTIVITY_LEVELS,
  GOAL_OPTIONS,
  SEX_OPTIONS,
  bmiCategory,
  calcAge,
  calcPlan,
  defaultGoalFor,
} from "@/lib/nutrition/bodyCalculator";

const fieldCls = "ui-field h-11 w-full px-3 text-xs";

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[11px] font-bold text-neutral-500">
        {label}
      </span>

      {children}

      {hint && (
        <span className="mt-1 block text-[10px] font-medium text-neutral-400">
          {hint}
        </span>
      )}
    </label>
  );
}

function Result({ label, value, unit, tone = "" }) {
  return (
    <div
      className={`ui-card-muted px-4 py-3 ${tone}`}
    >
      <div className="text-[11px] font-semibold text-neutral-400">
        {label}
      </div>

      <div className="mt-0.5 flex items-baseline gap-1">
        <span className="t-num text-lg font-extrabold text-neutral-900">
          {value}
        </span>

        {unit && (
          <span className="text-[11px] font-bold text-neutral-500">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

export default function CalorieCalculator({
  birthDay,
  height,
  initialWeight,
  latestWeight,
  bodyFat,
  fitnessGoal,
  gender: storedGender,
  memberId,
  hasMedical = false,
  nutritionPlan = null,
  hasMeasurement = true,
}) {
  // منشی فقط مشاهده می‌کند؛ ثبت هدف کالری فقط برای مدیر و مربی است (API هم همین را اعمال می‌کند).
  const { data: session } = useSession();
  const canApplyTarget = session?.user?.role !== "RECEPTION";

  const router = useRouter();
  const n = formatPersianNumber;

  const age = useMemo(() => calcAge(birthDay), [birthDay]);

  const [weight, setWeight] = useState(
    String(latestWeight ?? initialWeight ?? "")
  );

  const [heightVal, setHeightVal] = useState(String(height ?? ""));

  const [sex, setSex] = useState(storedGender || "");

  const [activity, setActivity] = useState("");

  const [goal, setGoal] = useState(defaultGoalFor(fitnessGoal));

  const [ageInput, setAgeInput] = useState(
    age != null ? String(age) : ""
  );

  const [bodyFatVal, setBodyFatVal] = useState(
    bodyFat != null ? String(bodyFat) : ""
  );

  // یک دکمه‌ی ثبت برای هر دو مقصد (برنامه‌ی غذایی فعال + آخرین اندازه‌گیری بدن)
  const [busy, setBusy] = useState(false);
  const [saveReport, setSaveReport] = useState(null); // { ok, lines: [{ok, text}] }

  // سطح فعالیت: مثل صفحه‌ی اختصاص، از روزهای تمرین در برنامه‌ی کلاس‌ها پیشنهاد می‌شود
  const [activitySuggested, setActivitySuggested] = useState(false);
  useEffect(() => {
    if (!memberId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/nutrition-plans/calc-profile?memberId=${memberId}`, { cache: "no-store" });
        if (!res.ok) return; // منشی یا خطا: انتخاب دستی می‌ماند
        const data = await res.json();
        const suggested = data?.profile?.suggestedActivity;
        if (!cancelled && suggested) {
          setActivity((cur) => cur || suggested);
          setActivitySuggested(true);
        }
      } catch {
        /* پیشنهاد اختیاری است */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [memberId]);

  const ageNum = ageInput === "" ? null : Number(ageInput);

  const plan = useMemo(
    () =>
      calcPlan({
        sex,
        weightKg: weight,
        heightCm: heightVal,
        age: ageNum,
        bodyFat: bodyFatVal === "" ? null : Number(bodyFatVal),
        activity,
        goal,
      }),
    [sex, weight, heightVal, ageNum, bodyFatVal, activity, goal]
  );

  /*
   * ثبت یک‌جای نتیجه‌ی محاسبه:
   *  - برنامه‌ی غذایی فعال: کالری + ماکروها (ادمین/مربی)
   *  - آخرین اندازه‌گیری بدن: BMR / TDEE / هدف (اگر اندازه‌گیری‌ای وجود داشته باشد)
   * هرکدام که ممکن نباشد، دلیلش در گزارش نوشته می‌شود؛ مربی دیگر مجبور نیست دو دکمه را جدا بزند.
   */
  async function saveAll() {
    if (!plan?.target || !memberId || busy) return;

    setBusy(true);
    setSaveReport(null);
    const lines = [];

    async function post(url, payload) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "ثبت انجام نشد.");
    }

    try {
      if (nutritionPlan && canApplyTarget) {
        try {
          await post(`/api/members/${memberId}/nutrition-target`, {
            targetCalories: plan.target,
            targetProtein: plan.macros.protein,
            targetCarbs: plan.macros.carbs,
            targetFat: plan.macros.fat,
          });
          lines.push({ ok: true, text: "هدف کالری و ماکرو روی برنامه‌ی غذایی ثبت شد." });
        } catch (e) {
          lines.push({ ok: false, text: `برنامه‌ی غذایی: ${e.message}` });
        }
      } else if (!nutritionPlan) {
        lines.push({ ok: false, text: "برنامه‌ی غذایی فعالی نیست؛ هدف روی برنامه ثبت نشد." });
      }

      if (hasMeasurement) {
        try {
          await post(`/api/members/${memberId}/body-measurements/energy`, {
            bmr: Math.round(plan.bmr.value),
            tdee: Math.round(plan.tdee),
            targetCalories: Math.round(plan.target),
            goalType: goal,
            activityLevel: activity,
            sex: sex || undefined,
            age: ageNum ?? undefined,
          });
          lines.push({ ok: true, text: "نتیجه روی آخرین اندازه‌گیری بدن ثبت شد." });
        } catch (e) {
          lines.push({ ok: false, text: `اندازه‌گیری بدن: ${e.message}` });
        }
      } else {
        lines.push({ ok: false, text: "اندازه‌گیری بدنی نیست؛ برای ثبت روی بدن (و ذخیره‌ی جنسیت و سن) ابتدا یک اندازه‌گیری ثبت کنید یا جنسیت و تاریخ تولد را در پروفایل شاگرد وارد کنید." });
      }

      setSaveReport({ ok: lines.some((l) => l.ok), lines });
      if (lines.some((l) => l.ok)) router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const category = bmiCategory(plan.bmi);

  const usedLatest =
    latestWeight != null && String(latestWeight) === weight;

  return (
    <section className="ui-card p-5">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          <Flame size={18} />
        </span>

        <div>
          <h2 className="t-section-title">
            BMI و کالری مورد نیاز
          </h2>

          <p className="text-[11px] font-medium text-neutral-400">
            برآورد روزانه بر اساس وزن، قد، سن و میزان فعالیت
          </p>
        </div>
      </div>

      {hasMedical && (
        <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-danger-100 bg-danger-50 px-4 py-3 text-[11px] font-bold leading-6 text-danger-800">
          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0"
          />

          <span>
            برای این شاگرد بیماری یا داروی مصرفی ثبت شده است.
            این اعداد فقط برآورد عمومی‌اند؛ پیش از اجرای برنامه‌ی
            کالری، آن را با پزشک یا متخصص تغذیه هماهنگ کنید.

            <Link
              href={`/members/${memberId}/information`}
              className="mr-1.5 underline underline-offset-2"
            >
              مشاهده در شناسنامه
            </Link>
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field
          label="وزن (کیلوگرم)"
          hint={usedLatest ? "آخرین اندازه‌گیری" : undefined}
        >
          <input
            type="number"
            inputMode="decimal"
            min="20"
            max="300"
            className={fieldCls}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </Field>

        <Field label="قد (سانتی‌متر)">
          <input
            type="number"
            inputMode="decimal"
            min="100"
            max="250"
            className={fieldCls}
            value={heightVal}
            onChange={(e) => setHeightVal(e.target.value)}
          />
        </Field>

        <Field
          label="سن (سال)"
          hint={
            birthDay
              ? "از تاریخ تولد"
              : "تاریخ تولد ثبت نشده؛ با «ثبت» همین عدد ذخیره می‌شود"
          }
        >
          <input
            type="number"
            inputMode="numeric"
            min="5"
            max="100"
            className={fieldCls}
            value={ageInput}
            onChange={(e) => setAgeInput(e.target.value)}
          />
        </Field>

        <Field
          label="درصد چربی بدن"
          hint={
            bodyFatVal === ""
              ? "اندازه‌گیری نشده"
              : "فرمول دقیق‌تر فعال است"
          }
        >
          <input
            type="number"
            inputMode="decimal"
            min="3"
            max="60"
            step="0.1"
            placeholder="اختیاری"
            className={fieldCls}
            value={bodyFatVal}
            onChange={(e) => setBodyFatVal(e.target.value)}
          />
        </Field>

        <Field
          label="جنسیت"
          hint={
            storedGender && sex === storedGender
              ? "از پرونده شاگرد"
              : undefined
          }
        >
          <select
            className={fieldCls}
            value={sex}
            onChange={(e) => setSex(e.target.value)}
          >
            <option value="">انتخاب کنید</option>

            {SEX_OPTIONS.map((o) => (
              <option
                key={o.value}
                value={o.value}
              >
                {o.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="میزان فعالیت" hint={activitySuggested ? "پیشنهاد از روی برنامه‌ی کلاس‌ها" : undefined}>
          <select
            className={fieldCls}
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
          >
            <option value="">انتخاب کنید</option>

            {ACTIVITY_LEVELS.map((o) => (
              <option
                key={o.value}
                value={o.value}
              >
                {o.label} — {o.hint}
              </option>
            ))}
          </select>
        </Field>

        <Field label="هدف">
          <select
            className={fieldCls}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
          >
            {GOAL_OPTIONS.map((o) => (
              <option
                key={o.value}
                value={o.value}
              >
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {bodyFatVal === "" && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-primary-50 px-4 py-3">
          <div className="flex items-start gap-2.5 text-[11px] font-bold leading-6 text-primary-800">
            <Ruler
              size={16}
              className="mt-0.5 shrink-0"
            />

            <span>
              درصد چربی این شاگرد اندازه‌گیری نشده است.
              با ثبت آن، برآورد کالری برای شاگرد عضلانی یا چاق
              دقیق‌تر می‌شود.
            </span>
          </div>

          {memberId != null && (
            <Link
              href={`/members/${memberId}/body-measurements`}
              className="shrink-0 rounded-xl bg-[var(--surface)] px-3 py-2 text-[11px] font-extrabold text-primary-800 shadow-sm ring-1 ring-primary-100 transition hover:bg-primary-100"
            >
              ثبت اندازه‌گیری
            </Link>
          )}
        </div>
      )}

      {/* BMI فقط با وزن و قد */}
      {plan.bmi != null && (
        <div className="ui-card-muted mt-4 flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="text-[11px] font-semibold text-neutral-400">
              شاخص توده بدنی (BMI)
            </div>

            <div className="t-num mt-0.5 text-lg font-extrabold text-neutral-900">
              {n(plan.bmi)}
            </div>
          </div>

          {category && (
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${category.tone}`}
            >
              {category.label}
            </span>
          )}
        </div>
      )}

      {/* کالری: بعد از انتخاب جنسیت و فعالیت */}
      {plan.tdee == null ? (
        <p className="mt-4 rounded-2xl bg-neutral-50 px-4 py-4 text-center text-xs font-medium text-neutral-400">
          برای محاسبه‌ی کالری، جنسیت و میزان فعالیت را انتخاب کنید
          و وزن، قد و سن را کامل کنید.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Result
              label="متابولیسم پایه (BMR)"
              value={n(plan.bmr.value)}
              unit="کیلوکالری"
            />

            <Result
              label="کالری نگه‌دارنده (TDEE)"
              value={n(plan.tdee)}
              unit="کیلوکالری"
            />
          </div>

          <div className="rounded-2xl bg-primary-600 px-5 py-4 text-white">
            <div className="text-[11px] font-semibold opacity-80">
              کالری پیشنهادی روزانه — {plan.goal.label}
            </div>

            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="t-num text-3xl font-extrabold">
                {n(plan.target)}
              </span>

              <span className="text-xs font-bold opacity-80">
                کیلوکالری
              </span>

              {plan.deltaKcal !== 0 && (
                <span
                  className="mr-auto text-[11px] font-bold opacity-90"
                  dir="ltr"
                >
                  {plan.deltaKcal > 0 ? "+" : "−"}
                  {toPersianDigits(
                    Math.abs(plan.deltaKcal)
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Result
              label="پروتئین"
              value={n(plan.macros.protein)}
              unit="گرم"
            />

            <Result
              label="کربوهیدرات"
              value={n(plan.macros.carbs)}
              unit="گرم"
            />

            <Result
              label="چربی"
              value={n(plan.macros.fat)}
              unit="گرم"
            />
          </div>

          {plan.warnings.length > 0 && (
            <ul className="space-y-1.5 rounded-2xl bg-warning-50 px-4 py-3 text-[11px] font-bold leading-6 text-warning-800">
              {plan.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}

          {memberId != null && (
            <div className="ui-card space-y-3 p-4">
              {nutritionPlan && (
                <p className="text-[11px] font-bold text-neutral-600">
                  برنامه غذایی فعال: {nutritionPlan.title}
                  {nutritionPlan.targetCalories != null && (
                    <span className="mr-2 font-medium text-neutral-400">
                      (هدف فعلی: {n(nutritionPlan.targetCalories)} کیلوکالری)
                    </span>
                  )}
                </p>
              )}

              {!nutritionPlan && (
                <p className="text-[11px] font-medium leading-6 text-neutral-500">
                  هنوز برنامه غذایی‌ای به این شاگرد اختصاص داده نشده است. در صفحه‌ی اختصاص، همین نیاز محاسبه‌شده
                  با میانگین قالب مقایسه می‌شود.
                  <Link
                    href={`/nutrition-plans?memberId=${memberId}`}
                    className="mr-1.5 font-bold text-primary-700 underline underline-offset-2"
                  >
                    برنامه‌های غذایی
                  </Link>
                </p>
              )}

              <button
                type="button"
                onClick={saveAll}
                disabled={busy || (!hasMeasurement && !(nutritionPlan && canApplyTarget))}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary-600 text-xs font-bold text-white shadow-sm transition hover:bg-primary-700 disabled:opacity-60"
              >
                <Utensils size={16} />
                {busy ? "در حال ثبت..." : `ثبت هدف (${n(plan.target)} کیلوکالری)`}
              </button>

              {saveReport && (
                <ul className="space-y-1">
                  {saveReport.lines.map((l) => (
                    <li
                      key={l.text}
                      className={`text-[11px] font-bold ${l.ok ? "text-success-700" : "text-neutral-500"}`}
                    >
                      {l.ok ? "✓ " : "• "}
                      {l.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <p className="text-[10px] font-medium leading-5 text-neutral-400">
            فرمول:{" "}
            {plan.bmr.formula === "Katch-McArdle"
              ? "Katch-McArdle (بر اساس درصد چربی)"
              : "Mifflin-St Jeor"}{" "}
            × ضریب فعالیت. این اعداد برآورد هستند و جایگزین نظر
            متخصص تغذیه نیستند.
          </p>
        </div>
      )}
    </section>
  );
}
