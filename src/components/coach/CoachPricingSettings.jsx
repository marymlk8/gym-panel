"use client";

import { useState } from "react";

const asText = (value) => value === null || value === undefined ? "" : String(value);
const normalize = (value) => String(value).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,٬\s]/g, "");

export default function CoachPricingSettings({ initialWorkoutPrice, initialNutritionPrice }) {
  const [workoutPlanPrice, setWorkoutPlanPrice] = useState(() => asText(initialWorkoutPrice));
  const [nutritionPlanPrice, setNutritionPlanPrice] = useState(() => asText(initialNutritionPrice));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/coach/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workoutPlanPrice: normalize(workoutPlanPrice), nutritionPlanPrice: normalize(nutritionPlanPrice) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ذخیره قیمت‌ها انجام نشد.");
      setWorkoutPlanPrice(asText(data.prices.workoutPlanPrice));
      setNutritionPlanPrice(asText(data.prices.nutritionPlanPrice));
      setMessage(data.message || "ذخیره شد.");
    } catch (err) {
      setError(err.message || "ذخیره قیمت‌ها انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="mb-5">
        <p className="text-xs font-bold tracking-wide text-text-muted">DEFAULT PLAN PRICES</p>
        <h2 className="mt-1 text-lg font-bold">قیمت پیش‌فرض برنامه‌ها</h2>
        <p className="mt-1 text-sm text-text-muted">این مبلغ هنگام ساخت برنامه خودکار پر می‌شود؛ قیمت هر برنامه را جداگانه هم می‌توانید تغییر دهید.</p>
      </div>
      <form onSubmit={save} className="space-y-4">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{message}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">قیمت پیش‌فرض برنامه تمرینی (تومان)</span>
            <input className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" dir="ltr" inputMode="numeric" value={workoutPlanPrice} onChange={(e) => setWorkoutPlanPrice(e.target.value)} placeholder="مثلاً ۵۰۰۰۰۰" />
            <span className="mt-1 block text-xs text-text-muted">خالی = تعیین‌نشده؛ صفر = رایگان</span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">قیمت پیش‌فرض برنامه غذایی (تومان)</span>
            <input className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm" dir="ltr" inputMode="numeric" value={nutritionPlanPrice} onChange={(e) => setNutritionPlanPrice(e.target.value)} placeholder="مثلاً ۵۰۰۰۰۰" />
            <span className="mt-1 block text-xs text-text-muted">خالی = تعیین‌نشده؛ صفر = رایگان</span>
          </label>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? "در حال ذخیره…" : "ذخیره قیمت‌های پیش‌فرض"}</button>
        </div>
      </form>
    </section>
  );
}
