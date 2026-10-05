"use client";

import { Input } from "@/components/ui";
import { toEnglishDigits } from "@/lib/formatters";

// ورودی مبلغ (تومان): ارقام فارسی/انگلیسی می‌پذیرد، هزارگان را خودکار می‌گذارد.
// value = رشته‌ی ارقام خام (بدون کاما)؛ onChange هم همان را برمی‌گرداند.
export default function MoneyInput({ value, onChange, ...props }) {
  const digits = toEnglishDigits(value ?? "").replace(/\D/g, "");
  const display = digits ? Number(digits).toLocaleString("en-US") : "";

  return (
    <Input
      dir="ltr"
      inputMode="numeric"
      autoComplete="off"
      placeholder="مثلاً 1,500,000"
      value={display}
      onChange={(e) => onChange(toEnglishDigits(e.target.value).replace(/\D/g, "").slice(0, 12))}
      className="text-left"
      {...props}
    />
  );
}
