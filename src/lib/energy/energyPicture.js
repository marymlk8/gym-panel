// src/lib/energy/energyPicture.js
// «تصویر کامل انرژی» یک شاگرد: محاسبه‌گر ← برنامه‌ی غذایی ← تمرین ← نتیجه‌ی واقعی (روند وزن).
// فقط برای تصمیم‌یاری است؛ چیزی را در برنامه‌ها تغییر نمی‌دهد.
//
// نکته‌ی مهم: TDEE محاسبه‌گر (BMR × ضریب فعالیت) از قبل شامل تمرین است؛
// پس کالری تمرین دوباره به آن اضافه نمی‌شود و فقط برای «همخوانی» با سطح فعالیت سنجیده می‌شود.

import { formatPersianNumber } from "@/lib/formatters";
import { intakeTolerance } from "@/lib/energy/thresholds";

const fa = (v) => formatPersianNumber(Math.round(v));

const num = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const KCAL_PER_KG = 7700;

/**
 * @param saved               آخرین محاسبه‌ی ذخیره‌شده { bmr, tdee, targetCalories, ... } یا null
 * @param planTarget          کالری هدف در برنامه‌ی غذایی فعال
 * @param planIntake          میانگین روزانه‌ی کالری غذاهای برنامه
 * @param workoutWeeklyKcal   برآورد کالری تمرین در هفته (mid)
 * @param weeklyRate          روند واقعی وزن (kg/هفته) یا null
 * @param hasNutritionPlan    آیا برنامه‌ی غذایی فعال وجود دارد؟
 */
export function buildEnergyPicture({
  saved = null,
  planTarget = null,
  planIntake = null,
  workoutWeeklyKcal = null,
  weeklyRate = null,
  hasNutritionPlan = false,
}) {
  const bmr = num(saved?.bmr);
  const tdee = num(saved?.tdee);
  const calcTarget = num(saved?.targetCalories);
  const pTarget = num(planTarget);
  const intake = num(planIntake);
  const burnWeek = num(workoutWeeklyKcal);
  const burnDay = burnWeek != null ? Math.round(burnWeek / 7) : null;
  const rate = num(weeklyRate);

  const calcDelta = calcTarget != null && tdee != null ? Math.round(calcTarget - tdee) : null;

  // مرجعِ مقایسه‌ی دریافت: اول هدف محاسبه‌شده، بعد هدف برنامه
  const refTarget = calcTarget ?? pTarget;
  const intakeGap = intake != null && refTarget != null ? Math.round(intake - refTarget) : null;

  // پیش‌بینی: دریافت − نگه‌دارنده
  const balance = intake != null && tdee != null ? Math.round(intake - tdee) : null;
  const predictedWeekly = balance != null ? Math.round(((balance * 7) / KCAL_PER_KG) * 100) / 100 : null;

  // نگه‌دارنده‌ی واقعی از روی روند وزن (وقتی دریافت و روند هر دو هست)
  const realTdee = intake != null && rate != null ? Math.round(intake - (rate * KCAL_PER_KG) / 7) : null;

  const verdicts = [];

  /* ۱) محاسبه هست ولی اعمال نشده / با برنامه نمی‌خواند */
  if (calcTarget != null) {
    if (!hasNutritionPlan) {
      verdicts.push({
        tone: "info",
        text: "کالری محاسبه‌شده ذخیره شده، اما این شاگرد هنوز برنامه‌ی غذایی فعال ندارد. با اختصاص برنامه، می‌توانید این هدف را در آن اعمال کنید.",
      });
    } else if (pTarget == null) {
      verdicts.push({
        tone: "info",
        text: "کالری محاسبه‌شده هنوز به‌عنوان هدف برنامه‌ی غذایی ثبت نشده است. در محاسبه‌گر می‌توانید آن را اعمال کنید.",
      });
    } else {
      const tol = intakeTolerance(calcTarget);
      if (Math.abs(pTarget - calcTarget) > tol) {
        verdicts.push({
          tone: "warning",
          text: `هدف برنامه‌ی غذایی (${fa(pTarget)}) با کالری محاسبه‌شده (${fa(calcTarget)}) فاصله دارد. یکی را بازبینی کنید.`,
        });
      }
    }
  }

  /* ۲) برنامه‌ی غذایی در برابر هدف */
  if (intakeGap != null) {
    const tol = intakeTolerance(refTarget);
    if (Math.abs(intakeGap) > tol) {
      verdicts.push({
        tone: "warning",
        text: `غذاهای برنامه حدود ${fa(Math.abs(intakeGap))} کیلوکالری ${intakeGap < 0 ? "کمتر" : "بیشتر"} از هدف است.`,
      });
    }
  }

  /* ۳) هدف کاهش وزن ولی دریافت بالاتر از نگه‌دارنده (و برعکس) */
  if (calcDelta != null && balance != null) {
    if (calcDelta < -100 && balance > 50) {
      verdicts.push({
        tone: "warning",
        text: "هدف محاسبه‌شده کاهش وزن است، اما کالری غذاهای برنامه بالاتر از نگه‌دارنده است؛ با این برنامه وزن کم نمی‌شود.",
      });
    } else if (calcDelta > 100 && balance < -50) {
      verdicts.push({
        tone: "warning",
        text: "هدف محاسبه‌شده افزایش وزن است، اما کالری غذاهای برنامه کمتر از نگه‌دارنده است.",
      });
    }
  }

  /* ۴) پیش‌بینی در برابر روند واقعی */
  if (predictedWeekly != null && rate != null) {
    const diff = Math.round((rate - predictedWeekly) * 100) / 100;
    if (Math.abs(diff) >= 0.3) {
      verdicts.push({
        tone: "info",
        text:
          "روند واقعی وزن با پیش‌بینی نمی‌خواند. معمولاً یعنی شاگرد کاملاً طبق برنامه نمی‌خورد، یا نگه‌دارنده‌ی واقعی بدنش با برآورد فرق دارد.",
      });
    } else {
      verdicts.push({
        tone: "success",
        text: "روند واقعی وزن با پیش‌بینی برنامه همخوان است.",
      });
    }
  }

  /* ۵) همخوانی تمرین با سطح فعالیت */
  let activityCheck = null;
  if (bmr != null && tdee != null && burnDay != null) {
    const allowance = Math.round(tdee - bmr * 1.2); // سهم فعالیتِ فرض‌شده بالاتر از کم‌تحرک
    if (allowance > 0) {
      const ratio = burnDay / allowance;
      activityCheck = { allowance, burnDay, ratio: Math.round(ratio * 100) / 100 };
      if (ratio < 0.25) {
        verdicts.push({
          tone: "info",
          text: "سطح فعالیتِ انتخاب‌شده در محاسبه بیشتر از چیزی است که برنامه‌ی تمرینی نشان می‌دهد؛ مگر شغل یا زندگی فعال داشته باشد، ممکن است نگه‌دارنده بالا برآورد شده باشد.",
        });
      } else if (ratio > 1) {
        verdicts.push({
          tone: "info",
          text: "کالری برنامه‌ی تمرینی از سهم فعالیتِ فرض‌شده در محاسبه بیشتر است؛ سطح فعالیت را بالاتر انتخاب کنید.",
        });
      }
    }
  }

  return {
    bmr,
    tdee,
    calcTarget,
    calcDelta,
    planTarget: pTarget,
    planIntake: intake,
    intakeGap,
    workout: { weekly: burnWeek, daily: burnDay },
    balance,
    predictedWeekly,
    actualWeekly: rate,
    realTdee,
    activityCheck,
    verdicts,
    hasAnything: [bmr, tdee, calcTarget, pTarget, intake, burnWeek].some((v) => v != null),
  };
}
