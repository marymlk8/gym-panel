// اعتبارسنجی مشترک ورودی‌ها (سمت سرور).
import { toEnglishDigits } from "@/lib/formatters";

// اگر باشگاه شاگرد خارجی (بدون کد ملی ایرانی) ثبت می‌کند، این را false کنید
// تا فقط «۱۰ رقم بودن» چک شود و الگوریتم کدملی اعمال نشود.
export const ENFORCE_NATIONAL_CODE_CHECKSUM = true;

/** ارقام فارسی/عربی → انگلیسی و حذف فاصله، خط تیره و جداکننده‌ها */
export function normalizeDigits(value) {
  return toEnglishDigits(value ?? "").replace(/[\s\-‐‑–—_.()]/g, "");
}

/**
 * کد ملی ایرانی. خروجی: { value } (ارقام انگلیسی) یا { error }
 */
export function validateNationalCode(raw) {
  const value = normalizeDigits(raw);
  if (!/^\d{10}$/.test(value)) {
    return { error: "کد ملی باید دقیقاً ۱۰ رقم باشد." };
  }
  if (ENFORCE_NATIONAL_CODE_CHECKSUM) {
    if (/^(\d)\1{9}$/.test(value)) return { error: "کد ملی نامعتبر است." };
    const digits = value.split("").map(Number);
    const sum = digits.slice(0, 9).reduce((acc, d, i) => acc + d * (10 - i), 0);
    const r = sum % 11;
    const ok = r < 2 ? digits[9] === r : digits[9] === 11 - r;
    if (!ok) return { error: "کد ملی نامعتبر است (رقم کنترل مطابقت ندارد)." };
  }
  return { value };
}

/**
 * شماره تلفن ایران: موبایل (09xxxxxxxxx) یا ثابت با پیش‌شماره (0xxxxxxxxxx).
 * پیشوندهای +98 / 0098 / 98 به 0 تبدیل می‌شوند. خروجی: { value } یا { error }
 */
export function validatePhone(raw, label = "شماره تماس") {
  let value = normalizeDigits(raw).replace(/^\+/, "");
  if (value.startsWith("0098")) value = `0${value.slice(4)}`;
  else if (value.startsWith("98") && value.length === 12) value = `0${value.slice(2)}`;

  if (!/^0\d{10}$/.test(value)) {
    return { error: `${label} باید ۱۱ رقم و با صفر شروع شود (مثل 09121234567).` };
  }
  return { value };
}
