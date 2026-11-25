// src/lib/periodExtension.js
// سقف «تمدید مهلت دوره»: هر دوره‌ی پرداخت‌شده فقط ONE بار قابل تمدید است.
// (تمدید مهلت پرداخت، یعنی شهریه‌ی پرداخت‌نشده، قانون جدای خودش را دارد: lib/graceExtension.js)
//
// یک منبع برای سرور (/api/tuition-periods/[id]/extend) و UI (TuitionForm، TuitionList)،
// تا هیچ‌وقت اعداد ناهمگون نشوند. تعداد تمدیدها از ردیف‌های TuitionPeriodExtension همان دوره شمرده می‌شود.

export const MAX_EXTENSIONS_PER_PERIOD = 1;

export const PERIOD_EXTENSION_LIMIT_MESSAGE =
  "این دوره قبلاً یک بار تمدید شده و بیشتر از یک بار قابل تمدید نیست. برای ادامه، شهریه‌ی جدید ثبت شود.";

/** @param used تعداد تمدیدهای قبلیِ همین دوره */
export function periodExtensionState(used, max = MAX_EXTENSIONS_PER_PERIOD) {
  const extensionsUsed = Math.max(0, Number(used) || 0);
  const extensionsLeft = max === null ? null : Math.max(0, max - extensionsUsed);
  return { extensionsUsed, extensionsLeft, limitReached: extensionsLeft === 0 };
}
