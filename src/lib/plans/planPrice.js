// قیمت قالب برنامه (رایگان | پولی با قیمت مشخص | هنوز قیمت‌گذاری نشده).
// منطق همان منطق برنامه‌ی تمرینی است تا هر دو بخش یک‌شکل رفتار کنند.

/**
 * @returns {{ error: string } | { isFree: boolean, price: number | null }}
 */
export function parsePlanPrice(rawIsFree, rawPrice) {
  const isFree = Boolean(rawIsFree);
  const hasPrice =
    rawPrice !== null && rawPrice !== undefined && String(rawPrice).trim() !== "";

  if (isFree || !hasPrice) return { isFree, price: null };

  const numeric = Number(
    String(rawPrice)
      .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/[,٬\s]/g, "")
  );

  if (!Number.isSafeInteger(numeric) || numeric < 0) {
    return { error: "قیمت برنامه باید یک مبلغ صحیح و نامنفی باشد." };
  }

  return { isFree: false, price: numeric };
}
