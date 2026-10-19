/**
 * تحلیل مستقل تعادل انرژی عضو.
 * این ماژول برنامه غذایی/تمرینی را تغییر نمی‌دهد و فقط برای Decision Support است.
 */

import { intakeTolerance } from "@/lib/energy/thresholds";

function num(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function calculateEnergyBalance({
  targetCalories,
  nutritionCalories,
  workoutWeeklyKcal,
  workoutSessions,
  workoutWeeklyKcalLow,
  workoutWeeklyKcalHigh,
  weight,
  previousWeight,
  daysBetweenMeasurements,
}) {
  const target = num(targetCalories);
  const intake = num(nutritionCalories);
  const weeklyExercise = num(workoutWeeklyKcal);
  const sessions = num(workoutSessions) || 0;
  const low = num(workoutWeeklyKcalLow);
  const high = num(workoutWeeklyKcalHigh);

  const intakeGap = target != null && intake != null ? Math.round(intake - target) : null;
  const exercisePerDay = weeklyExercise != null ? Math.round(weeklyExercise / 7) : null;
  const exercisePerSession = weeklyExercise != null && sessions > 0 ? Math.round(weeklyExercise / sessions) : null;

  let weightTrend = null;
  const w = num(weight);
  const pw = num(previousWeight);
  const days = num(daysBetweenMeasurements);
  if (w != null && pw != null && days > 0) {
    const delta = Math.round((w - pw) * 10) / 10;
    const weekly = Math.round((delta / days) * 7 * 10) / 10;
    weightTrend = { delta, weekly, days };
  }

  let status = "UNKNOWN";
  const warnings = [];
  if (target != null && intake != null) {
    const tolerance = intakeTolerance(target);
    if (Math.abs(intakeGap) <= tolerance) status = "ALIGNED";
    else if (intakeGap < 0) {
      status = "LOW_INTAKE";
      warnings.push(`دریافت برنامه غذایی حدود ${Math.abs(intakeGap)} کیلوکالری کمتر از هدف ثبت‌شده است.`);
    } else {
      status = "HIGH_INTAKE";
      warnings.push(`دریافت برنامه غذایی حدود ${intakeGap} کیلوکالری بیشتر از هدف ثبت‌شده است.`);
    }
  }

  // کالری تمرین در TDEE محاسبه‌شده توسط محاسبه‌گر معمولاً از قبل لحاظ شده است؛
  // بنابراین آن را دوباره به کسری/مازاد کالری اضافه نمی‌کنیم.
  if (weeklyExercise != null && sessions > 0) {
    warnings.push("کالری تمرین به‌صورت برآوردی است و برای جلوگیری از دوباره‌شماری، جدا از کالری هدف نمایش داده می‌شود.");
  }

  return {
    targetCalories: target,
    nutritionCalories: intake,
    intakeGap,
    workout: {
      sessionsPerWeek: sessions,
      weeklyKcal: weeklyExercise,
      weeklyKcalLow: low,
      weeklyKcalHigh: high,
      dailyAverageKcal: exercisePerDay,
      perSessionKcal: exercisePerSession,
    },
    weightTrend,
    status,
    warnings,
  };
}
