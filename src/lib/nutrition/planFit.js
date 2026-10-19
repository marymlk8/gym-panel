// src/lib/nutrition/planFit.js
// مقایسه‌ی «هر چیزی که محاسبه‌گر برای شاگرد حساب کرده» با «میانگین روزانه‌ی برنامه‌ی غذایی».
// فقط تصمیم‌یار است: هیچ مقداری را تغییر نمی‌دهد و چیزی ذخیره نمی‌کند.
//
// ورودی:
//   dailyAverage: { calories, protein, carbs, fat, fiber }  میانگین روزانه‌ی برنامه (calculatePlanTotals)
//   result:       خروجی calcPlan() برای همان شاگرد
//
// خروجی:
//   rows:        پنج ردیف (کالری، پروتئین، کربوهیدرات، چربی، فیبر) با هدف، میانگین، اختلاف و وضعیت
//   level:       «سطح برنامه» در برابر «سطحی که محاسبه‌گر بر اساس هدف شاگرد در نظر گرفته»
//   suggestions: پیشنهادهای متنی (دستی اعمال می‌شوند)

export const LEVEL_LABELS = {
  DEFICIT: "کاهشی (کسری کالری)",
  MAINTAIN: "تثبیت",
  SURPLUS: "افزایشی (مازاد کالری)",
};

// آستانه‌ی جهت: کمتر از ۵٪ تغییر نسبت به نیاز نگه‌دارنده = تثبیت
const LEVEL_EDGE_PCT = 5;
// اگر جهت یکی باشد ولی شدت بیش از این‌قدر (درصدِ امتیازی) فرق کند، هشدار «شدت» می‌دهیم
const INTENSITY_GAP_PCT = 7;

const ROW_DEFS = [
  { key: "calories", label: "کالری", unit: "kcal", low: 0.1, high: 0.1 },
  { key: "protein", label: "پروتئین", unit: "g", low: 0.1, high: 0.25 },
  { key: "carbs", label: "کربوهیدرات", unit: "g", low: 0.15, high: 0.15 },
  { key: "fat", label: "چربی", unit: "g", low: 0.15, high: 0.15 },
  // فیبر: بیشتر از هدف مشکلی نیست
  { key: "fiber", label: "فیبر", unit: "g", low: 0.2, high: Infinity },
];

function classify(pct) {
  if (pct < -LEVEL_EDGE_PCT) return "DEFICIT";
  if (pct > LEVEL_EDGE_PCT) return "SURPLUS";
  return "MAINTAIN";
}

const round = (n) => Math.round(n);

export function comparePlanToProfile({ dailyAverage, result }) {
  if (!result || result.tdee == null || !result.macros) return null;

  const targets = {
    calories: result.target,
    protein: result.macros.protein,
    carbs: result.macros.carbs,
    fat: result.macros.fat,
    fiber: result.macros.fiber,
  };

  const rows = ROW_DEFS.map((def) => {
    const target = targets[def.key];
    const avg = Number(dailyAverage?.[def.key]) || 0;
    const hasAvg = avg > 0;
    const diff = hasAvg ? round(avg - target) : null;
    const pct = hasAvg && target > 0 ? (avg - target) / target : null;
    let status = "none";
    if (hasAvg && pct != null) {
      if (pct < -def.low) status = "low";
      else if (pct > def.high) status = "high";
      else status = "ok";
    }
    return { ...def, target, avg: hasAvg ? avg : null, diff, pct, status };
  });

  /* ---------- سطح برنامه در برابر هدف شاگرد ---------- */
  let level = null;
  const avgCal = Number(dailyAverage?.calories) || 0;
  if (avgCal > 0 && result.tdee > 0) {
    const planPct = ((avgCal - result.tdee) / result.tdee) * 100;
    const expectedPct = ((result.target - result.tdee) / result.tdee) * 100;
    const planLevel = classify(planPct);
    const expectedLevel = classify(expectedPct);
    let verdict = "ok";
    if (planLevel !== expectedLevel) verdict = "mismatch";
    else if (Math.abs(planPct - expectedPct) > INTENSITY_GAP_PCT) verdict = "intensity";
    level = {
      planPct: Math.round(planPct * 10) / 10,
      expectedPct: Math.round(expectedPct * 10) / 10,
      planLevel,
      expectedLevel,
      goalLabel: result.goal?.label ?? null,
      verdict,
    };
  }

  /* ---------- پیشنهادها ---------- */
  const suggestions = [];
  const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));

  const cal = byKey.calories;
  if (cal.status === "low" || cal.status === "high") {
    const higher = cal.status === "high";
    suggestions.push({
      key: "calories",
      text: `میانگین کالری برنامه ${round(cal.avg)} و هدف شاگرد ${round(cal.target)} است؛ برای نزدیک شدن، مقدار وعده‌ها را حدود ${Math.abs(round(cal.pct * 100))}٪ ${higher ? "کمتر" : "بیشتر"} کنید (ضریب تقریبی ${(cal.target / cal.avg).toFixed(2)}).`,
    });
  }

  const macroHints = {
    protein: {
      low: "سهم منابع پروتئینی (مرغ، ماهی، تخم‌مرغ، لبنیات کم‌چرب، حبوبات) را در وعده‌ها بیشتر کنید.",
      high: "در صورت نیاز سهم منابع پروتئینی را کمی کم کنید.",
    },
    carbs: {
      low: "سهم نان، برنج، سیب‌زمینی یا میوه را کمی بیشتر کنید.",
      high: "سهم نان، برنج یا شیرینی‌ها را کمی کم کنید.",
    },
    fat: {
      low: "مقدار روغن، مغزها یا لبنیات پرچرب را کمی بیشتر کنید.",
      high: "مقدار روغن، مغزها یا غذاهای چرب را کمی کم کنید.",
    },
    fiber: {
      low: "سبزی، میوه، حبوبات و غلات کامل را بیشتر کنید.",
    },
  };
  for (const key of ["protein", "carbs", "fat", "fiber"]) {
    const r = byKey[key];
    if (r.status !== "low" && r.status !== "high") continue;
    const hint = macroHints[key]?.[r.status];
    if (!hint) continue;
    suggestions.push({
      key,
      text: `${r.label} برنامه حدود ${Math.abs(r.diff)} گرم ${r.status === "low" ? "کمتر" : "بیشتر"} از هدف است؛ ${hint}`,
    });
  }

  if (level?.verdict === "mismatch") {
    suggestions.unshift({
      key: "level",
      text: `سطح برنامه «${LEVEL_LABELS[level.planLevel]}» است اما هدف این شاگرد (${level.goalLabel}) سطح «${LEVEL_LABELS[level.expectedLevel]}» می‌خواهد؛ شاید قالب دیگری برای او مناسب‌تر باشد یا باید مقدار وعده‌ها تغییر کند.`,
    });
  } else if (level?.verdict === "intensity") {
    suggestions.unshift({
      key: "level",
      text: `جهت برنامه با هدف شاگرد یکی است، اما شدتش فرق دارد: برنامه حدود ${Math.abs(level.planPct)}٪ و هدف حدود ${Math.abs(level.expectedPct)}٪ نسبت به نیاز نگه‌دارنده است.`,
    });
  }

  const allOk =
    suggestions.length === 0 &&
    rows.some((r) => r.status !== "none");

  return { rows, level, suggestions, allOk };
}
