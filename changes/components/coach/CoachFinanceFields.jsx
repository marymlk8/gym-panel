"use client";

import { toEnglishDigits } from "@/lib/formatters";

/* ============================================================
   سهم مالی و قیمت برنامه‌های مربی
   - «درصد سهم از شهریه» و «درصد سهم از برنامه‌ها» دو مسیر کاملاً جدا هستند.
   - خالی گذاشتن یعنی «هنوز تعریف نشده» (نه صفر).
   - قیمت‌ها پیش‌فرضِ همین مربی‌اند؛ هنگام ثبت پرداخت قابل تغییرند.
============================================================ */

export const EMPTY_COACH_FINANCE = {
  tuitionSharePercent: "",
  planSharePercent: "",
  workoutPlanPrice: "",
  nutritionPlanPrice: "",
};

/** مقدار دریافتی از API ← رشته‌ی فرم */
export function coachFinanceToForm(coach) {
  const str = (v) => (v === null || v === undefined ? "" : String(v));
  return {
    tuitionSharePercent: str(coach?.tuitionSharePercent),
    planSharePercent: str(coach?.planSharePercent),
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
    ["tuitionSharePercent", "درصد سهم از شهریه"],
    ["planSharePercent", "درصد سهم از برنامه‌ها"],
  ]) {
    const raw = clean(values?.[key]);
    if (raw === "") {
      out[key] = null;
      continue;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > 100) {
      throw new Error(`${label} باید عددی بین ۰ تا ۱۰۰ باشد.`);
    }
    out[key] = n;
  }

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
        <h2 className="text-base font-black text-text">سهم مالی و قیمت برنامه‌ها</h2>
        <p className="mt-1 text-[11px] font-medium leading-5 text-text-muted">
          درصد سهم از شهریه و درصد سهم از برنامه‌ها کاملاً جدا هستند و تغییر یکی روی دیگری اثر ندارد.
          تغییر درصد فقط روی پرداخت‌های جدید اعمال می‌شود و پرداخت‌های قبلی همان‌طور که ثبت شده‌اند می‌مانند.
          خالی‌گذاشتن یعنی «تعریف نشده»؛ سهم مربی در گزارش صفر حساب می‌شود.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <FinanceInput
          label="درصد سهم مربی از شهریه‌ی کلاس"
          name="tuitionSharePercent"
          suffix="٪"
          hint="مثلاً ۵۰"
          value={values.tuitionSharePercent}
          onChange={onChange}
        />
        <FinanceInput
          label="درصد سهم مربی از برنامه‌ها"
          name="planSharePercent"
          suffix="٪"
          hint="برای برنامه‌ی تمرینی و غذایی؛ مثلاً ۷۰"
          value={values.planSharePercent}
          onChange={onChange}
        />
        <FinanceInput
          label="قیمت برنامه‌ی تمرینی"
          name="workoutPlanPrice"
          suffix="تومان"
          hint="قیمت پیش‌فرض این مربی؛ هنگام ثبت پرداخت قابل تغییر است"
          value={values.workoutPlanPrice}
          onChange={onChange}
        />
        <FinanceInput
          label="قیمت برنامه‌ی غذایی"
          name="nutritionPlanPrice"
          suffix="تومان"
          hint="قیمت پیش‌فرض این مربی؛ هنگام ثبت پرداخت قابل تغییر است"
          value={values.nutritionPlanPrice}
          onChange={onChange}
        />
      </div>
    </div>
  );
}
