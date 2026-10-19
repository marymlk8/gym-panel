// src/lib/nutrition/bodyCalculator.js
// محاسبات بدنی: BMI، سن، BMR، TDEE و کالری هدف.
// همه‌ی خروجی‌ها «برآورد» هستند و جایگزین نظر متخصص تغذیه نیستند.

export const SEX_OPTIONS = [
  { value: "MALE", label: "مرد" },
  { value: "FEMALE", label: "زن" },
];

export const ACTIVITY_LEVELS = [
  { value: "SEDENTARY", factor: 1.2, label: "کم‌تحرک", hint: "بدون ورزش منظم، کار پشت میز" },
  { value: "LIGHT", factor: 1.375, label: "فعالیت سبک", hint: "ورزش ۱ تا ۳ روز در هفته" },
  { value: "MODERATE", factor: 1.55, label: "فعالیت متوسط", hint: "ورزش ۳ تا ۵ روز در هفته" },
  { value: "HIGH", factor: 1.725, label: "فعالیت زیاد", hint: "ورزش ۶ تا ۷ روز در هفته" },
  { value: "VERY_HIGH", factor: 1.9, label: "فعالیت خیلی زیاد", hint: "تمرین سنگین روزانه یا کار بدنی سخت" },
];

export const GOAL_OPTIONS = [
  { value: "MAINTAIN", label: "تثبیت وزن", adjust: 0 },
  { value: "LOSE_SLOW", label: "کاهش وزن آرام", adjust: -0.1 },
  { value: "LOSE", label: "کاهش وزن", adjust: -0.2 },
  { value: "GAIN", label: "افزایش وزن / حجم", adjust: 0.1 },
  // اهداف ورزشکار: کسری ملایم‌تر و پروتئین بیشتر برای حفظ عضله
  { value: "ATHLETE_FAT_LOSS", label: "چربی‌سوزی (ورزشکار)", adjust: -0.15, proteinPerKg: 2.4, fatPct: 0.25, proteinCapPct: 0.4, athlete: true },
  // کات: کوتاه‌مدت و شدیدتر برای خط‌انداختن روی بدن
  { value: "CUT", label: "کات (خط‌انداختن / آماده‌سازی)", adjust: -0.25, proteinPerKg: 2.6, fatPct: 0.2, proteinCapPct: 0.4, athlete: true, isCut: true },
];

/** هدف ورزشی ثبت‌شده‌ی شاگرد → هدف پیش‌فرض محاسبه‌گر */
export function defaultGoalFor(fitnessGoal) {
  if (fitnessGoal === "WEIGHT_LOSS" || fitnessGoal === "FAT_LOSS") return "LOSE";
  if (fitnessGoal === "MUSCLE_GAIN") return "GAIN";
  return "MAINTAIN";
}

// ستون goalType رشته‌ی آزاد است. از این پس مقدار کاملِ هدف محاسبه‌گر ذخیره می‌شود (مثلاً CUT یا LOSE_SLOW)،
// ولی رکوردهای قدیمی با loss | gain | maintain هم خوانده می‌شوند.
const LEGACY_STORED_GOAL = { loss: "LOSE", gain: "GAIN", maintain: "MAINTAIN" };

/** تعداد جلسات تمرین در هفته → سطح فعالیت پیشنهادی (یک تعریف برای همه‌ی بخش‌ها) */
export function activityFromSessions(sessionsPerWeek) {
  const n = Number(sessionsPerWeek);
  if (!n || n <= 0) return null;
  if (n <= 2) return "LIGHT";
  if (n <= 5) return "MODERATE";
  return "HIGH";
}

/** مقدار ذخیره‌شده (جدید یا قدیمی) → مقدار GOAL_OPTIONS یا null */
export function storedGoalToGoal(stored) {
  if (!stored) return null;
  if (GOAL_OPTIONS.some((g) => g.value === stored)) return stored;
  return LEGACY_STORED_GOAL[stored] ?? null;
}

/** برچسب فارسی هدف ذخیره‌شده */
export function storedGoalLabel(stored) {
  const goal = storedGoalToGoal(stored);
  return GOAL_OPTIONS.find((g) => g.value === goal)?.label ?? "";
}

/**
 * مبنای محاسبه‌ی یک شاگرد (سطح فعالیت و هدف):
 * اول آخرین «ثبت محاسبه‌گر» در پرونده، بعد پیشنهاد خودکار (برنامه‌ی کلاس‌ها و هدف ورزشی).
 * پنل تناسب و بنر بازنگری هر دو از همین تابع استفاده می‌کنند تا همیشه یک مبنا داشته باشند.
 *
 * @param profile  profile از loadCalcProfile ({ suggestedActivity, fitnessGoal, ... })
 * @param saved    saved از loadCalcProfile یا null
 * @returns { activity, goal, from: "saved" | "auto" }
 */
export function resolveCalcBasis(profile, saved) {
  const savedActivity = ACTIVITY_LEVELS.some((a) => a.value === saved?.activityLevel) ? saved.activityLevel : null;
  const savedGoal = storedGoalToGoal(saved?.goalType);
  return {
    activity: savedActivity || profile?.suggestedActivity || "LIGHT",
    goal: savedGoal || defaultGoalFor(profile?.fitnessGoal),
    from: savedActivity || savedGoal ? "saved" : "auto",
  };
}

function num(v) {
  // null / undefined / "" یعنی «مقدار وارد نشده»؛ نباید به 0 تبدیل شود
  // (قبلاً سن خالی 0 حساب می‌شد و BMR حدود ۱۵۰ کیلوکالری بیشتر درمی‌آمد).
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** BMI = وزن (کیلوگرم) ÷ مجذور قد (متر) */
export function calcBmi(weightKg, heightCm) {
  const w = num(weightKg);
  const h = num(heightCm);
  if (!w || !h || w <= 0 || h <= 0) return null;
  const m = h / 100;
  return Math.round((w / (m * m)) * 10) / 10;
}

/** دسته‌بندی بزرگسالان (WHO) */
export function bmiCategory(bmi) {
  if (bmi == null) return null;
  if (bmi < 18.5) return { label: "کم‌وزن", tone: "bg-warning-100 text-warning-800" };
  if (bmi < 25) return { label: "طبیعی", tone: "bg-success-100 text-success-800" };
  if (bmi < 30) return { label: "اضافه‌وزن", tone: "bg-warning-100 text-warning-800" };
  return { label: "چاقی", tone: "bg-danger-100 text-danger-800" };
}

/** سن بر حسب سال کامل از تاریخ تولد */
export function calcAge(birthDay, now = new Date()) {
  if (!birthDay) return null;
  const b = new Date(birthDay);
  if (Number.isNaN(b.getTime())) return null;
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}

/**
 * BMR (متابولیسم پایه).
 * اگر درصد چربی موجود باشد از Katch-McArdle استفاده می‌شود (دقیق‌تر برای ورزشکاران)،
 * در غیر این صورت Mifflin-St Jeor.
 */
export function calcBmr({ sex, weightKg, heightCm, age, bodyFat }) {
  const w = num(weightKg);
  const h = num(heightCm);
  const a = num(age);
  const bf = num(bodyFat);
  if (!w || !h || a == null || !sex) return null;

  if (bf != null && bf > 3 && bf < 60) {
    const lbm = w * (1 - bf / 100);
    return { value: Math.round(370 + 21.6 * lbm), formula: "Katch-McArdle" };
  }
  const base = 10 * w + 6.25 * h - 5 * a;
  return { value: Math.round(base + (sex === "MALE" ? 5 : -161)), formula: "Mifflin-St Jeor" };
}

/**
 * محاسبه‌ی کامل: BMI، BMR، TDEE، کالری هدف و ماکروها + هشدارها.
 * برای زیر ۱۸ سال فقط «تثبیت» پیشنهاد می‌شود (رژیم کاهش وزن بدون نظر پزشک مناسب نیست).
 */
export function calcPlan({ sex, weightKg, heightCm, age, bodyFat, activity, goal }) {
  const bmi = calcBmi(weightKg, heightCm);
  const bmr = calcBmr({ sex, weightKg, heightCm, age, bodyFat });
  const act = ACTIVITY_LEVELS.find((x) => x.value === activity);
  if (!bmr || !act) return { bmi, bmr, tdee: null };

  const tdee = Math.round(bmr.value * act.factor);
  const warnings = [];
  const isMinor = age != null && age < 18;

  let goalDef = GOAL_OPTIONS.find((g) => g.value === goal) || GOAL_OPTIONS[0];
  if (isMinor && goalDef.adjust !== 0) {
    warnings.push("برای زیر ۱۸ سال، کاهش یا افزایش وزن با کالری‌شماری توصیه نمی‌شود؛ عدد تثبیت نمایش داده شد. برنامه را با پزشک یا متخصص تغذیه هماهنگ کنید.");
    goalDef = GOAL_OPTIONS[0];
  }

  let target = Math.round(tdee * (1 + goalDef.adjust));
  const floor = sex === "MALE" ? 1500 : 1200;
  if (goalDef.adjust < 0 && target < floor) {
    if (tdee <= floor) {
      // نیاز روزانه‌ی خود شاگرد از حداقل ایمن کمتر است؛ کسری ممکن نیست، پس تثبیت.
      target = tdee;
      warnings.push(`نیاز روزانه‌ی این شاگرد (${tdee}) از حداقل ایمن (${floor}) کمتر یا برابر است؛ کاهش کالری پیشنهاد نمی‌شود. با پزشک یا متخصص تغذیه هماهنگ کنید.`);
    } else {
      target = floor;
      warnings.push(`کالری هدف به حداقل ایمن (${floor}) رسید؛ کمتر از این بدون نظارت پزشک توصیه نمی‌شود.`);
    }
  }

  const w = num(weightKg);
  const proteinPerKg =
    goalDef.proteinPerKg ?? (goalDef.adjust < 0 ? 2.0 : goalDef.adjust > 0 ? 1.8 : 1.6);

  // برای BMI ≥ 30 (مگر درصد چربی پایین ثبت شده باشد) پروتئین را از روی وزنِ مرجع
  // (وزن در BMI = 25) حساب می‌کنیم، نه وزن واقعی؛ وگرنه عدد غیرواقعی بالا درمی‌آید.
  const bf = num(bodyFat);
  const leanEnough = bf != null && bf < 25;
  const hM = num(heightCm) / 100;
  const proteinBaseKg = bmi != null && bmi >= 30 && !leanEnough ? 25 * hM * hM : w;

  // سقف: پروتئین بیشتر از ۳۵٪ کالری نشود
  const protein = Math.min(
    Math.round(proteinBaseKg * proteinPerKg),
    Math.round((target * (goalDef.proteinCapPct ?? 0.35)) / 4)
  );
  const fat = Math.round((target * (goalDef.fatPct ?? 0.25)) / 9);
  const carbs = Math.max(0, Math.round((target - protein * 4 - fat * 9) / 4));
  const fiber = Math.round((target / 1000) * 14); // ~۱۴ گرم به ازای هر ۱۰۰۰ کیلوکالری

  // هشدارهای مخصوص کات / چربی‌سوزی ورزشکار
  if (goalDef.athlete && !isMinor) {
    const limit = sex === "MALE" ? 20 : 28; // بالاتر از این، کات معمولاً لازم/مناسب نیست
    if (bf == null) {
      warnings.push("درصد چربی وارد نشده؛ برای این هدف بهتر است درصد چربی اندازه‌گیری شود تا کالری دقیق‌تر و پروتئین درست‌تر محاسبه شود.");
    } else if (bf > limit) {
      warnings.push(`درصد چربی (${bf}٪) بالاتر از محدوده‌ی معمول کات است؛ ابتدا «کاهش وزن» معمولی مناسب‌تر است.`);
    }
  }
  if (goalDef.isCut && !isMinor) {
    warnings.push("کات دوره‌ای کوتاه‌مدت (حدود ۸ تا ۱۲ هفته) و سخت‌گیرانه است؛ حتماً با نظارت مربی یا متخصص تغذیه انجام شود و بعد از آن یک دوره تثبیت داشته باشد. هر ۲ تا ۳ هفته وزن و دور کمر را بررسی و کالری را تنظیم کنید.");
  }

  if (bmi != null && bmi < 18.5 && goalDef.adjust < 0) {
    warnings.push("BMI کمتر از ۱۸٫۵ است؛ کاهش وزن برای این شاگرد مناسب نیست.");
  }

  return {
    bmi,
    bmr,
    tdee,
    goal: goalDef,
    target,
    deltaKcal: target - tdee,
    macros: { protein, carbs, fat, fiber },
    warnings,
    isMinor,
  };
}
