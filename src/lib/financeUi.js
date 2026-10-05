// src/lib/financeUi.js
// ابزارهای سمت کلاینت صفحه‌های مالی: بازه‌ی شمسی، تبدیل تاریخ، برچسب‌ها.
import moment from "moment-jalaali";
import { toEnglishDigits } from "@/lib/formatters";

export const JALALI_FORMAT = "jYYYY/jMM/jDD";

export const JALALI_MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];

export const QUICK_RANGES = [
  ["thisMonth", "این ماه"],
  ["lastMonth", "ماه قبل"],
  ["last3Months", "۳ ماه اخیر"],
  ["last6Months", "۶ ماه اخیر"],
  ["thisYear", "امسال"],
  ["all", "همه‌ی زمان‌ها"],
  ["custom", "بازه دلخواه"],
];

export const OUTFLOW_METHOD_OPTIONS = [
  ["CASH", "نقدی"],
  ["BANK_TRANSFER", "واریز بانکی (پایا/ساتنا)"],
  ["CARD_TO_CARD", "کارت به کارت"],
  ["POS", "کارتخوان"],
  ["CHEQUE", "چک"],
];

export const EXPENSE_CATEGORY_OPTIONS = [
  ["RENT", "اجاره و شارژ ساختمان"],
  ["UTILITIES", "قبوض (آب، برق، گاز، تلفن، اینترنت)"],
  ["MAINTENANCE", "تعمیرات و نگهداری"],
  ["EQUIPMENT", "خرید دستگاه و تجهیزات"],
  ["SALARY", "حقوق پرسنل (غیر از مربیان)"],
  ["SUPPLIES", "اقلام مصرفی و بهداشتی"],
  ["MARKETING", "تبلیغات و بازاریابی"],
  ["TAX_AND_LEGAL", "بیمه، مالیات و عوارض"],
  ["OTHER", "سایر"],
];

/** [شروع, پایان] به‌صورت moment؛ برای "all" و "custom" null */
export function rangeFor(id) {
  const now = moment();
  if (id === "thisMonth") return [now.clone().startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "lastMonth") {
    const m = now.clone().subtract(1, "jMonth");
    return [m.clone().startOf("jMonth"), m.clone().endOf("jMonth")];
  }
  if (id === "last3Months") return [now.clone().subtract(2, "jMonth").startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "last6Months") return [now.clone().subtract(5, "jMonth").startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "thisYear") return [now.clone().startOf("jYear"), now.clone().endOf("jYear")];
  return null;
}

export function todayJalali() {
  return moment().format(JALALI_FORMAT);
}

/** رشته‌ی شمسی (۱۴۰۵/۰۷/۱۲ یا 1405/07/12) → moment معتبر یا null */
export function parseJalali(value) {
  const text = toEnglishDigits(value).trim().replace(/-/g, "/");
  const m = moment(text, JALALI_FORMAT, true);
  return m.isValid() ? m : null;
}

/**
 * تاریخ شمسی → ISO برای API.
 * اگر روز انتخابی «امروز» باشد، همین لحظه فرستاده می‌شود (تا در آینده حساب نشود).
 */
export function jalaliToIso(value) {
  const m = parseJalali(value);
  if (!m) return null;
  if (m.isSame(moment(), "day")) return new Date().toISOString();
  return m.startOf("day").toISOString();
}

export function isoToJalali(value) {
  if (!value) return "";
  const m = moment(value);
  return m.isValid() ? m.format(JALALI_FORMAT) : "";
}

/** "1405-07" → "مهر ۱۴۰۵" */
export function monthLabel(key) {
  const [y, m] = String(key).split("-");
  const name = JALALI_MONTHS[Number(m) - 1] || key;
  return `${name} ${Number(y).toLocaleString("fa-IR", { useGrouping: false })}`;
}

/**
 * query بازه برای API. برای "all" هیچ start/end نمی‌فرستد.
 * خروجی: { params } یا { error }
 */
export function buildRangeParams({ quick, start, end }) {
  const params = new URLSearchParams();
  if (quick === "all") return { params };
  const s = parseJalali(start);
  const e = parseJalali(end);
  if (!s || !e) return { error: "فرمت تاریخ نادرست است (مثال: ۱۴۰۵/۰۷/۱۲)." };
  if (s.isAfter(e, "day")) return { error: "تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد." };
  params.set("start", s.clone().startOf("day").toISOString());
  params.set("end", e.clone().endOf("day").toISOString());
  return { params };
}

/** پیام خطای API یا متن پیش‌فرض */
export async function readJson(res) {
  return res.json().catch(() => ({}));
}
