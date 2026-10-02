// src/lib/workout/energyEstimate.js
// برآورد تقریبی انرژی مصرفی برنامه‌ی تمرین با وزنه (روش MET).
//   کالری = MET × وزن (کیلوگرم) × زمان (ساعت)
// دقت کلی حدود ±۲۰ تا ۳۰٪ است؛ خروجی همیشه به‌صورت بازه نمایش داده می‌شود.

const DEFAULTS = { sets: 3, reps: 10, restSeconds: 75 };
const SECONDS_PER_REP = 3.5; // ریتم معمول اجرا
const TRANSITION_SECONDS = 60; // جابه‌جایی و تنظیم دستگاه بین حرکت‌ها
const RANGE = 0.2; // ±۲۰٪

function num(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function avg(list) {
  const nums = list.filter((x) => x != null);
  return nums.length ? nums.reduce((s, x) => s + x, 0) / nums.length : null;
}

/** MET تمرین با وزنه بر اساس شدت (RPE مقدم است، بعد درصد 1RM) */
export function pickMet(exercises) {
  const rpe = avg(exercises.map((e) => num(e.rpe)));
  if (rpe != null) {
    if (rpe < 6) return { met: 3.5, basis: "RPE" };
    if (rpe < 7.5) return { met: 4.5, basis: "RPE" };
    if (rpe < 9) return { met: 5.0, basis: "RPE" };
    return { met: 6.0, basis: "RPE" };
  }
  const pct = avg(exercises.map((e) => num(e.intensityPercent)));
  if (pct != null) {
    if (pct < 60) return { met: 3.5, basis: "درصد 1RM" };
    if (pct < 75) return { met: 4.5, basis: "درصد 1RM" };
    if (pct < 85) return { met: 5.0, basis: "درصد 1RM" };
    return { met: 6.0, basis: "درصد 1RM" };
  }
  return { met: 4.5, basis: "پیش‌فرض" };
}

/** حرکت‌های پشت‌سرهم با linkGroup یکسان (سوپرست/دراپ‌ست) یک بلوک‌اند */
function buildBlocks(exercises) {
  const blocks = [];
  for (const ex of exercises) {
    const last = blocks[blocks.length - 1];
    if (ex.linkGroup && last && last[0].linkGroup === ex.linkGroup) last.push(ex);
    else blocks.push([ex]);
  }
  return blocks;
}

/** زمان تقریبی یک روز تمرین (ثانیه) + اینکه چه مقدارهایی پیش‌فرض بوده‌اند */
export function estimateDaySeconds(exercises) {
  let assumed = false;
  let seconds = 0;
  const blocks = buildBlocks(exercises);

  blocks.forEach((block, index) => {
    const rounds = Math.max(
      ...block.map((e) => {
        const s = num(e.sets);
        if (s == null || s <= 0) assumed = true;
        return s && s > 0 ? s : DEFAULTS.sets;
      })
    );
    const work = block.reduce((sum, e) => {
      const r = num(e.reps);
      if (r == null || r <= 0) assumed = true;
      return sum + (r && r > 0 ? r : DEFAULTS.reps) * SECONDS_PER_REP;
    }, 0);
    const rest = Math.max(
      ...block.map((e) => {
        const r = num(e.restSeconds);
        if (r == null) assumed = true;
        return r != null ? r : DEFAULTS.restSeconds;
      })
    );

    seconds += rounds * work + (rounds - 1) * rest;
    if (index < blocks.length - 1) seconds += TRANSITION_SECONDS;
  });

  return { seconds: Math.round(seconds), assumed };
}

/** برآورد یک روز: { minutes, kcal: {low, mid, high}, met, assumed } */
export function estimateDay(exercises = [], weightKg) {
  const list = exercises.filter((e) => e && (e.name || e.sets || e.reps));
  if (list.length === 0) return null;

  const { seconds, assumed } = estimateDaySeconds(list);
  const { met, basis } = pickMet(list);
  const w = num(weightKg);
  const hours = seconds / 3600;
  const mid = w && w > 0 ? met * w * hours : null;

  return {
    minutes: Math.round(seconds / 60),
    met,
    metBasis: basis,
    assumed,
    kcal: mid == null ? null : {
      low: Math.round(mid * (1 - RANGE)),
      mid: Math.round(mid),
      high: Math.round(mid * (1 + RANGE)),
    },
  };
}

/** برآورد کل برنامه: هر روز + جمع (با فرض یک‌بار اجرای هر روز در هفته) */
export function estimatePlan(days = [], weightKg) {
  const perDay = days.map((d) => ({ dayNumber: d.dayNumber, ...(estimateDay(d.exercises || [], weightKg) || {}) }));
  const valid = perDay.filter((d) => d.minutes != null);
  const sum = (pick) => valid.reduce((s, d) => s + (pick(d) ?? 0), 0);
  const hasKcal = valid.some((d) => d.kcal);

  return {
    perDay,
    sessionsPerWeek: valid.length,
    weeklyMinutes: sum((d) => d.minutes),
    weeklyKcal: hasKcal
      ? { low: sum((d) => d.kcal?.low), mid: sum((d) => d.kcal?.mid), high: sum((d) => d.kcal?.high) }
      : null,
    assumed: valid.some((d) => d.assumed),
  };
}

/** سطح فعالیت متناسب با تعداد جلسات تمرین در هفته (هماهنگ با کارت کالری) */
export function suggestActivityLabel(sessionsPerWeek) {
  if (!sessionsPerWeek) return null;
  if (sessionsPerWeek <= 2) return "فعالیت سبک (ورزش ۱ تا ۳ روز در هفته)";
  if (sessionsPerWeek <= 5) return "فعالیت متوسط (ورزش ۳ تا ۵ روز در هفته)";
  return "فعالیت زیاد (ورزش ۶ تا ۷ روز در هفته)";
}
