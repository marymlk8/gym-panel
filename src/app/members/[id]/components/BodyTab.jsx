"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  ChevronLeft,
  Percent,
  Plus,
  Ruler,
  Scale,
  Target,
} from "lucide-react";

import CalorieCalculator from "./CalorieCalculator";
import BodyAnalysis from "./BodyAnalysis";
import EnergyBalanceCard from "./EnergyBalanceCard";
import MemberFitPanel from "@/components/nutrition/MemberFitPanel";
import { Card, Metric, SmallLink, Empty } from "./BodyUi";
import { bmiCategory, calcBmi } from "@/lib/nutrition/bodyCalculator";
import { getFitnessGoalText } from "@/lib/memberLabels";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

/* ============================================================
   تب «بدن و تغذیه»
   ۱) وضعیت بدن + تحلیل  ۲) تراز انرژی (محاسبه‌گر ← برنامه ← تمرین ← نتیجه)
   ۳) محاسبه‌گر  ۴) سوابق اخیر اندازه‌گیری
============================================================ */

export default function BodyTab({
  memberId,
  profile,
  measurement = null,
  savedEnergy = null,
  recentMeasurements = [],
  analysis = null,
  nutritionPlan = null,
  workoutPlan = null,
}) {
  const n = formatPersianNumber;
  const [energy, setEnergy] = useState(null);
  const hasAnyPlan = Boolean(nutritionPlan || workoutPlan);

  useEffect(() => {
    if (!hasAnyPlan || !memberId) return;
    let cancelled = false;
    fetch(`/api/members/${memberId}/energy-balance`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && (data?.nutrition || data?.workout)) setEnergy(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasAnyPlan, memberId]);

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

  const hasAnyBody = [initialWeight, currentWeight, height, bodyFat, bmi].some((v) => v != null);

  const trend = energy?.balance?.weightTrend ?? null;

  return (
    <div className="space-y-6">
      {/* ۱) وضعیت بدن */}
      <Card
        icon={Activity}
        title="وضعیت بدن"
        subtitle="وزن، قد، BMI و درصد چربی"
        action={
          <div className="flex flex-wrap gap-2">
            <SmallLink href={`/body-measurements/new?memberId=${memberId}`} primary>
              <Plus size={14} />
              اندازه‌گیری جدید
            </SmallLink>
            <SmallLink href={`/members/${memberId}/body-measurements`}>
              همه‌ی سوابق
              <ChevronLeft size={14} />
            </SmallLink>
          </div>
        }
      >
        {hasAnyBody ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Metric icon={Scale} label="وزن اولیه" value={initialWeight != null ? n(initialWeight) : null} unit="کیلوگرم" />

            <Metric
              icon={Scale}
              label="وزن فعلی"
              value={currentWeight != null ? n(currentWeight) : null}
              unit="کیلوگرم"
              hint={measurement?.createdAt ? `اندازه‌گیری ${formatPersianDate(measurement.createdAt)}` : "هنوز اندازه‌گیری نشده"}
            >
              {weightDelta != null && weightDelta !== 0 && (
                <span dir="ltr" className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-extrabold text-neutral-600">
                  {weightDelta > 0 ? "+" : "−"}
                  {n(Math.abs(weightDelta), { maximumFractionDigits: 1 })}
                </span>
              )}
            </Metric>

            <Metric icon={Ruler} label="قد" value={height != null ? n(height) : null} unit="سانتی‌متر" />

            <Metric icon={Activity} label="شاخص توده بدنی (BMI)" value={bmi != null ? n(bmi, { maximumFractionDigits: 1 }) : null}>
              {category && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${category.tone}`}>{category.label}</span>
              )}
            </Metric>

            <Metric
              icon={Percent}
              label="درصد چربی بدن"
              value={bodyFat != null ? n(bodyFat, { maximumFractionDigits: 1 }) : null}
              unit="٪"
              hint={bodyFat == null ? "اندازه‌گیری نشده" : undefined}
            />

            <Metric icon={Target} label="هدف ورزشی" value={goalText} />
          </div>
        ) : (
          <Empty>هنوز وزن یا قدی برای این شاگرد ثبت نشده است.</Empty>
        )}

        {trend && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-neutral-50 px-4 py-3 text-[11px] font-bold text-neutral-600">
            <Scale size={15} />
            روند وزن: {trend.weekly > 0 ? "+" : ""}
            {n(trend.weekly, { maximumFractionDigits: 2 })} کیلوگرم در هفته (بر اساس دو اندازه‌گیری اخیر)
          </div>
        )}
      </Card>

      {/* تحلیل ترکیب بدن: چربی/عضله، نسبت‌ها، وزن سالم، تغییر دور اندام‌ها، هشدارها */}
      <BodyAnalysis analysis={analysis} memberId={memberId} />

      {/* ۲) تراز انرژی: محاسبه‌گر ← برنامه‌ی غذایی ← تمرین ← نتیجه‌ی واقعی */}
      <EnergyBalanceCard
        memberId={memberId}
        savedEnergy={savedEnergy}
        energy={energy}
        nutritionPlan={nutritionPlan}
        workoutPlan={workoutPlan}
        weeklyRate={analysis?.weeklyRate ?? null}
        currentWeight={currentWeight}
      />

      {/* تناسب برنامه‌ی غذایی با خروجی همین محاسبه‌گر (کالری، ماکروها، فیبر، سطح هدف) */}
      {energy?.nutrition?.dailyAverage && (
        <MemberFitPanel
          key={`${savedEnergy?.calculatedAt ?? "none"}-${nutritionPlan?.targetCalories ?? "none"}`}
          memberId={memberId}
          dailyAverage={energy.nutrition.dailyAverage}
          lockBasis
        />
      )}

      {/* ۳) محاسبه‌گر */}
      <CalorieCalculator
        birthDay={profile.birthDay}
        height={height}
        initialWeight={initialWeight}
        latestWeight={currentWeight}
        bodyFat={bodyFat}
        fitnessGoal={profile.fitnessGoal}
        gender={profile.gender}
        memberId={memberId}
        hasMedical={Boolean(profile.medicalConditions?.trim() || profile.medications?.trim())}
        hasMeasurement={recentMeasurements.length > 0}
        nutritionPlan={nutritionPlan}
      />

      {/* ۴) سوابق اخیر */}
      <Card
        icon={Ruler}
        title="سوابق اخیر اندازه‌گیری"
        action={
          recentMeasurements.length > 0 && (
            <SmallLink href={`/members/${memberId}/body-measurements`}>
              مشاهده همه
              <ChevronLeft size={14} />
            </SmallLink>
          )
        }
      >
        {recentMeasurements.length === 0 ? (
          <Empty>هنوز اندازه‌گیری‌ای ثبت نشده است.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="ui-table w-full text-right text-xs">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] font-bold text-neutral-400">
                  <th className="py-2 pl-3 font-bold">تاریخ</th>
                  <th className="py-2 pl-3 font-bold">وزن (kg)</th>
                  <th className="py-2 pl-3 font-bold">تغییر</th>
                  <th className="py-2 font-bold">چربی (٪)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {recentMeasurements.map((m, i) => {
                  const prev = recentMeasurements[i + 1];
                  const diff =
                    m.weight != null && prev?.weight != null
                      ? Math.round((m.weight - prev.weight) * 10) / 10
                      : null;
                  return (
                    <tr key={m.id}>
                      <td className="py-2.5 pl-3 font-medium text-neutral-600">{m.date ? formatPersianDate(m.date) : "—"}</td>
                      <td className="t-num py-2.5 pl-3 font-extrabold text-neutral-900">{m.weight != null ? n(m.weight) : "—"}</td>
                      <td className="py-2.5 pl-3" dir="ltr">
                        {diff != null && diff !== 0 ? (
                          <span className="text-[11px] font-bold text-neutral-500">
                            {diff > 0 ? "+" : "−"}
                            {n(Math.abs(diff), { maximumFractionDigits: 1 })}
                          </span>
                        ) : (
                          <span className="text-neutral-300">—</span>
                        )}
                      </td>
                      <td className="t-num py-2.5 font-bold text-neutral-700">{m.bodyFat != null ? n(m.bodyFat, { maximumFractionDigits: 1 }) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
