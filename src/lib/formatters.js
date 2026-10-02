import moment from "moment-jalaali";

/**
 * تبدیل اعداد انگلیسی و عربی به اعداد فارسی
 * فقط برای نمایش در UI
 */
export function toPersianDigits(value) {
  if (value === null || value === undefined) return "";

  return String(value)
    .replace(/[0-9]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[digit])
    .replace(/[٠-٩]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"["٠١٢٣٤٥٦٧٨٩".indexOf(digit)]);
}

/**
 * نمایش عدد بدون تغییر مقدار اصلی
 *
 * مثال:
 * 1250000 → ۱٬۲۵۰٬۰۰۰
 *
 * برای درصد یا اعداد اعشاری می‌توان options استاندارد Intl.NumberFormat را پاس داد:
 * formatPersianNumber(12.345, { maximumFractionDigits: 1 }) → ۱۲٫۳
 * formatPersianNumber(4.2, { maximumFractionDigits: 1, signDisplay: "exceptZero" }) → +۴٫۲
 */
export function formatPersianNumber(value, options) {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  const number = Number(value);

  if (Number.isNaN(number)) {
    return toPersianDigits(value);
  }

  return new Intl.NumberFormat("fa-IR", options).format(number);
}

/**
 * نمایش درصد فارسی
 *
 * مثال:
 * 12.345 → ۱۲٫۳٪
 */
export function formatPersianPercent(value, maximumFractionDigits = 1) {
  if (value === null || value === undefined || value === "") {
    return "";
  }

  return `${formatPersianNumber(value, { maximumFractionDigits })}٪`;
}

/**
 * نمایش تاریخ میلادی ذخیره‌شده به تاریخ شمسی
 *
 * مثال:
 * 2026-09-15 → ۱۴۰۵/۰۶/۲۴
 */
export function formatPersianDate(value) {
  if (!value) return "";

  const date = moment(value);

  if (!date.isValid()) return "";

  return toPersianDigits(date.format("jYYYY/jMM/jDD"));
}

/**
 * نمایش تاریخ و ساعت
 *
 * مثال:
 * 2026-09-15T18:30:00
 * → ۱۴۰۵/۰۶/۲۴ - ۱۸:۳۰
 */
export function formatPersianDateTime(value) {
  if (!value) return "";

  const date = moment(value);

  if (!date.isValid()) return "";

  return toPersianDigits(
    date.format("jYYYY/jMM/jDD - HH:mm")
  );
}

/**
 * نمایش ساعت
 *
 * مثال:
 * 18:30 → ۱۸:۳۰
 */
export function formatPersianTime(value) {
  if (!value) return "";

  const date = moment(value, [
    "HH:mm",
    "HH:mm:ss",
  ]);

  if (!date.isValid()) return "";

  return toPersianDigits(date.format("HH:mm"));
}
export function toEnglishDigits(value) { if (value === null || value === undefined) return ""; return String(value) .replace(/[۰-۹]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit)) .replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit)); }
/**
 * فرمت‌بندی اعداد به صورت واحد پولی تومان با ارقام فارسی و جداکننده هزارگان
 * @param {number|string} value
 * @returns {string}
 */
export function formatToman(value) {
  if (value === null || value === undefined || value === "") return "۰ تومان";
  const formatted = formatPersianNumber(value);
  return `${formatted} تومان`;
}
