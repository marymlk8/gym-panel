"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Flame,
  Percent,
  Plus,
  Ruler,
  Scale,
  Target,
  Utensils,
} from "lucide-react";

import CalorieCalculator from "./CalorieCalculator";
import { bmiCategory, calcBmi } from "@/lib/nutrition/bodyCalculator";
import { getFitnessGoalText } from "@/lib/memberLabels";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

/* ============================================================
   اجزای کوچک (همه‌ی عددهای این کارت از همین یک Metric می‌آیند)
============================================================ */

function Metric({ icon: Icon, label, value, unit, hint, children }) {
  const has = value != null && value !== "";

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/60 px-4 py-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-600 shadow-sm ring-1 ring-neutral-100">
        <Icon size={18} />
      </span>

      <div className="min-w-0">
        <div className="text-[11px] font-semibold text-neutral-400">{label}</div>

        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span className="t-num text-lg font-extrabold text-neutral-900">
            {has ? value : "—"}
          </span>

          {has && unit && (
            <span className="text-[11px] font-bold text-neutral-500">{unit}</span>
          )}

          {children}
        </div>

        {hint && (
          <div className="mt-0.5 text-[10px] font-medium text-neutral-400">{hint}</div>
        )}
      </div>
    </div>
  );
}

function GroupLabel({ children }) {
  return (
    <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-wide text-neutral-400">
      {children}
    </h3>
  );
}

/* ============================================================
   کارت یکپارچه‌ی «پروفایل بدنی و هدف»

   همه‌ی داده‌های بدنی این شاگرد یک‌جا:
   وزن اولیه / فعلی ← قد ← BMI ← درصد چربی ← هدف ورزشی
   کالری هدف ← کالری دریافتی (برنامه غذایی) ← کالری مصرفی (تمرین)
   + محاسبه‌گر کالری (جمع‌شده)
============================================================ */

export default function BodyProfileSection({
  memberId,
  profile,
  measurement = null,
  nutritionPlan = null,
  workoutPlan = null,
  activeTuitionPeriodId = null,
}) {
  const n = formatPersianNumber;
  const [energy, setEnergy] = useState(null);

  const hasBothPlans = Boolean(nutritionPlan && workoutPlan);

  useEffect(() => {
    if (!hasBothPlans || !memberId) return;

    let cancelled = false;

    fetch(`/api/members/${memberId}/energy-balance`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.nutrition && data?.workout) setEnergy(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [hasBothPlans, memberId]);

  if (!profile) return null;

  /* ---------- وضعیت بدن ---------- */
  const goalText = getFitnessGoalText(profile);
  const initialWeight = profile.initialWeight ?? null;
  const currentWeight = measurement?.weight ?? null;
  const height = profile.height ?? null;
  const bodyFat = measurement?.bodyFat ?? profile.bodyFat ?? null;

  const bmi = calcBmi(currentWeight ?? initialWeight, height) ?? profile.bmi ?? null;
  const category = bmiCategory(bmi);

  const weightDelta =
    initialWeight != null && currentWeight != null
      ? Math.round((Number(currentWeight) - Number(initialWeight)) * 10) / 10
      : null;

  const hasAnyBody =
    initialWeight != null || currentWeight != null || height != null || bodyFat != null || bmi != null;

  /* ---------- انرژی ---------- */
  const targetCalories = energy?.nutrition?.targetCalories ?? nutritionPlan?.targetCalories ?? null;
  const intakeCalories = energy?.nutrition?.dailyAverageCalories ?? null;
  const weeklyBurn = energy?.workout?.estimate?.weeklyKcal?.mid ?? null;
  const balance = energy?.balance ?? null;
  const trend = balance?.weightTrend ?? null;

  const aligned = balance?.status === "ALIGNED";

  return (
    <section className="ui-card p-5">
      {/* سربرگ */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <Activity size={18} />
          </span>

          <div>
            <h2 className="t-section-title">پروفایل بدنی و هدف</h2>
            <p className="text-[11px] font-medium text-neutral-400">
              وزن، قد، BMI، چربی و کالری در یک نگاه
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {goalText && (
            <span className="inline-flex max-w-[16rem] items-center gap-1.5 truncate rounded-full bg-primary-50 px-3 py-1.5 text-xs font-extrabold text-primary-800">
              <Target size={13} className="shrink-0" />
              {goalText}
            </span>
          )}

          <Link
            href={`/members/${memberId}/body-measurements/new`}
            className="inline-flex items-center gap-1 rounded-xl bg-primary-50 px-3 py-2 text-xs font-bold text-primary-800 transition-colors hover:bg-primary-100"
          >
            <Plus size={14} />
            اندازه‌گیری جدید
          </Link>

          <Link
            href={`/members/${memberId}/body-measurements`}
            className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-700 transition-colors hover:bg-neutral-50"
          >
            سوابق
            <ChevronLeft size={14} />
          </Link>
        </div>
      </div>

      {/* ۱) وضعیت بدن */}
      <GroupLabel>وضعیت بدن</GroupLabel>

      {hasAnyBody ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Metric
            icon={Scale}
            label="وزن اولیه"
            value={initialWeight != null ? n(initialWeight) : null}
            unit="کیلوگرم"
          />

          <Metric
            icon={Scale}
            label="وزن فعلی"
            value={currentWeight != null ? n(currentWeight) : null}
            unit="کیلوگرم"
            hint={
              measurement?.createdAt
                ? `اندازه‌گیری ${formatPersianDate(measurement.createdAt)}`
                : "اندازه‌گیری نشده"
            }
          >
            {weightDelta != null && weightDelta !== 0 && (
              <span
                dir="ltr"
                className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-extrabold text-neutral-600"
              >
                {weightDelta > 0 ? "+" : "−"}
                {n(Math.abs(weightDelta), { maximumFractionDigits: 1 })}
              </span>
            )}
          </Metric>

          <Metric
            icon={Ruler}
            label="قد"
            value={height != null ? n(height) : null}
            unit="سانتی‌متر"
          />

          <Metric
            icon={Activity}
            label="شاخص توده بدنی (BMI)"
            value={bmi != null ? n(bmi, { maximumFractionDigits: 1 }) : null}
          >
            {category && (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${category.tone}`}>
                {category.label}
              </span>
            )}
          </Metric>

          <Metric
            icon={Percent}
            label="درصد چربی بدن"
            value={bodyFat != null ? n(bodyFat, { maximumFractionDigits: 1 }) : null}
            unit="٪"
            hint={bodyFat == null ? "اندازه‌گیری نشده" : undefined}
          />

          <Metric
            icon={Target}
            label="هدف ورزشی"
            value={goalText}
          />
        </div>
      ) : (
        <p className="rounded-2xl bg-neutral-50 px-4 py-5 text-center text-xs font-medium text-neutral-400">
          هنوز وزن یا قدی برای این شاگرد ثبت نشده است.
        </p>
      )}

      {trend && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-neutral-50 px-4 py-3 text-[11px] font-bold text-neutral-600">
          <Scale size={15} />
          روند وزن: {trend.weekly > 0 ? "+" : ""}
          {n(trend.weekly, { maximumFractionDigits: 2 })} کیلوگرم در هفته (بر اساس دو اندازه‌گیری اخیر)
        </div>
      )}

      {/* ۲) انرژی و تغذیه */}
      <div className="mt-6 flex items-center justify-between gap-3">
        <GroupLabel>انرژی و تغذیه</GroupLabel>

        {balance && (
          <span
            className={`mb-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold ${
              aligned ? "bg-success-50 text-success-700" : "bg-warning-50 text-warning-700"
            }`}
          >
            {aligned ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
            {aligned ? "دریافت و هدف هم‌راستا" : "نیازمند بازبینی"}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Metric
          icon={Target}
          label="کالری هدف روزانه"
          value={targetCalories != null ? n(Math.round(targetCalories)) : null}
          unit="kcal"
          hint={!nutritionPlan ? "برنامه غذایی تعیین نشده" : undefined}
        />

        <Metric
          icon={Utensils}
          label="کالری دریافتی (برنامه غذایی)"
          value={intakeCalories != null ? n(Math.round(intakeCalories)) : null}
          unit="kcal / روز"
          hint={
            balance?.intakeGap != null && balance.intakeGap !== 0
              ? `${n(Math.abs(balance.intakeGap))} ${balance.intakeGap < 0 ? "کمتر" : "بیشتر"} از هدف`
              : undefined
          }
        />

        <Metric
          icon={Flame}
          label="کالری مصرفی (تمرین)"
          value={weeklyBurn != null ? n(Math.round(weeklyBurn)) : null}
          unit="kcal / هفته"
          hint={!workoutPlan ? "برنامه تمرینی تعیین نشده" : undefined}
        />
      </div>

      {balance?.warnings?.length > 0 && (
        <div className="mt-3 space-y-1 rounded-2xl bg-warning-50 px-4 py-3 text-[10px] font-bold leading-5 text-warning-800">
          {balance.warnings.map((warning) => (
            <div key={warning}>• {warning}</div>
          ))}
        </div>
      )}

      {/* ۳) محاسبه‌گر — جمع‌شده تا کارت شلوغ نشود */}
      <details className="group mt-6 rounded-2xl border border-border-soft">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold text-text-secondary [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2">
            <Flame size={15} />
            محاسبه‌گر BMI و کالری مورد نیاز
          </span>

          <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
        </summary>

        <div className="border-t border-border-soft p-4">
          <CalorieCalculator
            embedded
            birthDay={profile.birthDay}
            height={height}
            initialWeight={initialWeight}
            latestWeight={currentWeight}
            bodyFat={bodyFat}
            fitnessGoal={profile.fitnessGoal}
            gender={profile.gender}
            memberId={memberId}
            hasMedical={Boolean(profile.medicalConditions?.trim() || profile.medications?.trim())}
            nutritionPlan={nutritionPlan}
            activeTuitionPeriodId={activeTuitionPeriodId}
          />
        </div>
      </details>
    </section>
  );
}
