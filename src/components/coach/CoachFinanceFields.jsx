"use client";

import { toEnglishDigits } from "@/lib/formatters";

/* ============================================================
   قیمت برنامه‌های مربی
   - سهم باشگاه/مربی دیگر اینجا تعریف نمی‌شود؛ از «تنظیمات ← سهم باشگاه از شهریه» انجام می‌شود.
   - «فروش مستقل برنامه»: این قیمت‌ها ثابت‌اند و هنگام فروش قابل ویرایش نیستند (قیمت و سهم‌ها پیش از ثبت نمایش داده می‌شود).
   - در «پرداخت شهریه‌ی کلاس» همین قیمت‌ها پیش‌فرض‌اند و آنجا قابل تغییرند.
============================================================ */

export const EMPTY_COACH_FINANCE = {
  workoutPlanPrice: "",
  nutritionPlanPrice: "",
};

/** مقدار دریافتی از API ← رشته‌ی فرم */
export function coachFinanceToForm(coach) {
  const str = (v) => (v === null || v === undefined ? "" : String(v));
  return {
    workoutPlanPrice: str(coach?.workoutPlanPrice),
    nutritionPlanPrice: str(coach?.nutritionPlanPrice),
  };
}

function clean(value) {
  return toEnglishDigits(String(value ?? ""))
    .replace(/[,٬\s]/g, "")
    .replace(/٫/g, ".")
    .trim();
}

/** رشته‌ی فرم ← بدنه‌ی درخواست (خالی = null). خطای اعتبارسنجی را throw می‌کند. */
export function coachFinanceToPayload(values) {
  const out = {};

  for (const [key, label] of [
    ["workoutPlanPrice", "قیمت برنامه‌ی تمرینی"],
    ["nutritionPlanPrice", "قیمت برنامه‌ی غذایی"],
  ]) {
    const raw = clean(values?.[key]);
    if (raw === "") {
      out[key] = null;
      continue;
    }
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0) {
      throw new Error(`${label} باید عددی صحیح و غیرمنفی (تومان) باشد.`);
    }
    out[key] = n;
  }

  return out;
}

const inputCls =
  "h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-text outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-100";

function FinanceInput({ label, hint, suffix, name, value, onChange }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-text-secondary">{label}</span>
      <div className="relative">
        <input
          type="text"
          inputMode="decimal"
          dir="ltr"
          name={name}
          value={value}
          onChange={(e) => onChange(name, e.target.value)}
          placeholder="تعریف نشده"
          className={`${inputCls} ${suffix ? "pl-16" : ""}`}
        />
        {suffix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-text-muted">
            {suffix}
          </span>
        )}
      </div>
      {hint && <span className="mt-1 block text-[11px] font-medium text-text-muted">{hint}</span>}
    </label>
  );
}

export default function CoachFinanceFields({ values, onChange }) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
      <div className="border-b border-border pb-2">
        <h2 className="text-base font-black text-text">قیمت برنامه‌ها</h2>
        <p className="mt-1 text-[11px] font-medium leading-5 text-text-muted">
          سهم باشگاه و مربی از «تنظیمات ← سهم باشگاه از شهریه» مشخص می‌شود.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <FinanceInput
          label="قیمت برنامه‌ی تمرینی"
          name="workoutPlanPrice"
          suffix="تومان"
          hint="قیمت ثابت فروش مستقل؛ بدون قیمت، فروشِ این برنامه ممکن نیست (۰ = رایگان)"
          value={values.workoutPlanPrice}
          onChange={onChange}
        />
        <FinanceInput
          label="قیمت برنامه‌ی غذایی"
          name="nutritionPlanPrice"
          suffix="تومان"
          hint="قیمت ثابت فروش مستقل؛ بدون قیمت، فروشِ این برنامه ممکن نیست (۰ = رایگان)"
          value={values.nutritionPlanPrice}
          onChange={onChange}
        />
      </div>
    </div>
  );
}
