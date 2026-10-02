// src/lib/memberHeaderMetrics.js
// داده‌های بدنی «کلیدی» که در هدر پرونده نشان داده می‌شود.
// هم page.jsx و هم MemberShell (صفحه‌های زیرمجموعه) از همین‌جا می‌سازند تا هدر همه‌جا یکسان باشد.

import { calcBmi } from "@/lib/nutrition/bodyCalculator";

const num = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * @param member            رکورد شاگرد (height, initialWeight, bodyFat)
 * @param latestMeasurement آخرین اندازه‌گیری بدنی (یا null)
 * @param savedEnergy       آخرین محاسبه‌ی ذخیره‌شده‌ی کالری (یا null)
 * @param nutritionPlan     برنامه‌ی غذایی فعال (یا null)
 */
export function buildHeaderMetrics({ member, latestMeasurement = null, savedEnergy = null, nutritionPlan = null }) {
  const weight = num(latestMeasurement?.weight) ?? num(member?.initialWeight);
  const height = num(member?.height);
  const bodyFat = num(latestMeasurement?.bodyFat) ?? num(member?.bodyFat);

  return {
    weight,
    weightIsInitial: num(latestMeasurement?.weight) == null && weight != null,
    height,
    bodyFat,
    bmi: calcBmi(weight, height),
    // اولویت: هدف ثبت‌شده در برنامه‌ی غذایی؛ بعد آخرین محاسبه‌ی ذخیره‌شده
    targetCalories: num(nutritionPlan?.targetCalories) ?? num(savedEnergy?.targetCalories),
  };
}

/** آخرین محاسبه‌ی ذخیره‌شده‌ی انرژی از میان اندازه‌گیری‌ها (به‌صورت داده‌ی ساده و قابل‌ارسال به کلاینت) */
export function pickSavedEnergy(measurements = []) {
  const saved = measurements
    .filter((m) => m?.bmr != null && m?.targetCalories != null)
    .sort((a, b) => new Date(b.calculatedAt || b.createdAt || 0) - new Date(a.calculatedAt || a.createdAt || 0))[0];

  if (!saved) return null;

  return {
    bmr: num(saved.bmr),
    tdee: num(saved.tdee),
    targetCalories: num(saved.targetCalories),
    goalType: saved.goalType || null,
    activityLevel: saved.activityLevel || null,
    calculatedAt: saved.calculatedAt ? new Date(saved.calculatedAt).toISOString() : null,
    basedOnWeight: num(saved.weight),
  };
}

/** n اندازه‌گیری آخر به‌صورت داده‌ی ساده */
export function pickRecentMeasurements(measurements = [], limit = 6) {
  return measurements.slice(0, limit).map((m) => ({
    id: m.id,
    date: (m.createdAt || m.tuitionPeriod?.startDate)
      ? new Date(m.createdAt || m.tuitionPeriod.startDate).toISOString()
      : null,
    weight: num(m.weight),
    bodyFat: num(m.bodyFat),
  }));
}
