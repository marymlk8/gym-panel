// src/lib/memberLabels.js
// برچسب‌های فارسی مشترک برای سطح و هدف ورزشی شاگرد
// (هم هدر پرونده و هم صفحه‌ی اول پرونده از همین‌جا می‌خوانند)

export const LEVEL_LABELS = {
  BEGINNER: "مبتدی",
  ELEMENTARY: "مقدماتی",
  INTERMEDIATE: "متوسط",
  UPPER_INTERMEDIATE: "فوق متوسط",
  ADVANCED: "پیشرفته",
  PROFESSIONAL: "حرفه‌ای",
};

export const FITNESS_GOAL_LABELS = {
  WEIGHT_LOSS: "کاهش وزن",
  MUSCLE_GAIN: "افزایش حجم عضلانی",
  FAT_LOSS: "چربی‌سوزی",
  FITNESS: "تناسب اندام و فرم‌دهی",
  STRENGTH: "افزایش قدرت و توان",
  ENDURANCE: "بهبود استقامت بدنی",
  FLEXIBILITY: "افزایش انعطاف‌پذیری",
  REHABILITATION: "حرکات اصلاحی و توان‌بخشی",
  HEALTH: "سلامت عمومی",
  OTHER: "سایر اهداف",
};

export function getLevelLabel(level) {
  if (!level || level === "-") return null;
  return LEVEL_LABELS[level] || level;
}

/** متن هدف ورزشی؛ اگر «سایر» باشد توضیح دستی خودش نمایش داده می‌شود */
export function getFitnessGoalText(member) {
  if (!member?.fitnessGoal) return null;
  if (member.fitnessGoal === "OTHER" && member.fitnessGoalOther) return member.fitnessGoalOther;
  return FITNESS_GOAL_LABELS[member.fitnessGoal] || member.fitnessGoal;
}
