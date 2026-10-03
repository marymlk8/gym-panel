"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Save } from "lucide-react";
import CalorieAssistant from "@/components/nutrition/CalorieAssistant";
import { VisibilityPicker } from "@/components/plans/PlanVisibility";
import { PlanPriceFields, planPriceFromRecord, planPricePayload } from "@/components/plans/PlanPriceFields";

function normalizeDigits(value) {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/٫/g, ".")
    .trim();
}

function toFieldString(value) {
  return value == null ? "" : String(value);
}

const inputClass =
  "h-11 w-full rounded-xl border border-neutral-200 px-3 text-sm outline-none focus:border-emerald-500";

export default function EditNutritionPlanClient({ id }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    isActive: true,
    visibility: "PRIVATE",
    price: { isFree: false, price: "" },
    targetCalories: "",
    targetProtein: "",
    targetCarbs: "",
    targetFat: "",
    targetFiber: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/nutrition-plans/${id}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "دریافت برنامه انجام نشد.");
        if (!cancelled) {
          setForm({
            title: data.title || "",
            description: data.description || "",
            isActive: Boolean(data.isActive),
            visibility: data.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE",
            price: planPriceFromRecord(data),
            targetCalories: toFieldString(data.targetCalories),
            targetProtein: toFieldString(data.targetProtein),
            targetCarbs: toFieldString(data.targetCarbs),
            targetFat: toFieldString(data.targetFat),
            targetFiber: toFieldString(data.targetFiber),
          });
        }
      } catch (err) {
        if (!cancelled) setError(err?.message || "خطا در دریافت برنامه.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [id]);

  function setField(field, value) {
    setForm((p) => ({ ...p, [field]: value }));
  }

  // مقادیر پیشنهادی محاسبه‌گر فقط داخل فرم پر می‌شوند؛ ذخیره با دکمه‌ی «ذخیره تغییرات» انجام می‌شود.
  function applyTargets(values) {
    setForm((p) => ({
      ...p,
      targetCalories: String(values.targetCalories ?? ""),
      targetProtein: String(values.targetProtein ?? ""),
      targetCarbs: String(values.targetCarbs ?? ""),
      targetFat: String(values.targetFat ?? ""),
      targetFiber: String(values.targetFiber ?? ""),
    }));
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch(`/api/nutrition-plans/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          isActive: form.isActive,
          visibility: form.visibility,
          ...planPricePayload(form.price),
          targetCalories: form.targetCalories === "" ? null : Number(normalizeDigits(form.targetCalories)),
          targetProtein: form.targetProtein === "" ? null : Number(normalizeDigits(form.targetProtein)),
          targetCarbs: form.targetCarbs === "" ? null : Number(normalizeDigits(form.targetCarbs)),
          targetFat: form.targetFat === "" ? null : Number(normalizeDigits(form.targetFat)),
          targetFiber: form.targetFiber === "" ? null : Number(normalizeDigits(form.targetFiber)),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "ذخیره انجام نشد.");
      setForm({
        title: data.title || form.title,
        description: data.description || "",
        isActive: Boolean(data.isActive),
        visibility: data.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE",
        price: planPriceFromRecord(data),
        targetCalories: toFieldString(data.targetCalories),
        targetProtein: toFieldString(data.targetProtein),
        targetCarbs: toFieldString(data.targetCarbs),
        targetFat: toFieldString(data.targetFat),
        targetFiber: toFieldString(data.targetFiber),
      });
      setMessage("اطلاعات برنامه با موفقیت ذخیره شد.");
    } catch (err) {
      setError(err?.message || "خطا در ذخیره برنامه.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div dir="rtl" className="p-10 text-center text-sm font-bold">در حال دریافت برنامه...</div>;

  return (
    <main dir="rtl" className="min-h-screen bg-neutral-50 p-4 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href={`/nutrition-plans/${id}`} className="inline-flex items-center gap-2 text-xs font-bold text-neutral-500"><ArrowRight size={16} /> بازگشت به جزئیات برنامه</Link>
        <div><h1 className="mt-3 text-2xl font-extrabold">ویرایش برنامه غذایی</h1><p className="mt-1 text-sm text-neutral-500">عنوان، توضیحات و هدف روزانه‌ی برنامه را ویرایش کنید.</p></div>
        {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{error}</div>}
        {message && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-700">{message}</div>}
        {/* خارج از <form> است تا Enter داخل فیلدهای محاسبه‌گر فرم را ذخیره نکند */}
        <CalorieAssistant onApply={applyTargets} />
        <form onSubmit={save} className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <VisibilityPicker value={form.visibility} onChange={(value) => setField("visibility", value)} disabled={saving} />
          <PlanPriceFields value={form.price} onChange={(value) => setField("price", value)} disabled={saving} />
          <label className="block space-y-2"><span className="text-xs font-extrabold">عنوان برنامه</span><input required className={inputClass} value={form.title} onChange={(e) => setField("title", e.target.value)} /></label>
          <label className="block space-y-2"><span className="text-xs font-extrabold">توضیحات</span><textarea className="min-h-28 w-full rounded-xl border border-neutral-200 p-3 text-sm outline-none focus:border-emerald-500" value={form.description} onChange={(e) => setField("description", e.target.value)} /></label>

          <div className="space-y-2">
            <span className="text-xs font-extrabold">هدف روزانه (اختیاری)</span>
            <p className="text-[11px] text-neutral-400">
              اگر پر شود، در صفحه‌ی برنامه و برگه‌ی چاپ با میانگین محاسبه‌شده از روی مواد غذایی مقایسه می‌شود.
            </p>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
              <input className={inputClass} placeholder="کالری (kcal)" value={form.targetCalories} onChange={(e) => setField("targetCalories", e.target.value)} />
              <input className={inputClass} placeholder="پروتئین (g)" value={form.targetProtein} onChange={(e) => setField("targetProtein", e.target.value)} />
              <input className={inputClass} placeholder="کربوهیدرات (g)" value={form.targetCarbs} onChange={(e) => setField("targetCarbs", e.target.value)} />
              <input className={inputClass} placeholder="چربی (g)" value={form.targetFat} onChange={(e) => setField("targetFat", e.target.value)} />
              <input className={inputClass} placeholder="فیبر (g)" value={form.targetFiber} onChange={(e) => setField("targetFiber", e.target.value)} />
            </div>
          </div>

          <label className="flex items-center gap-3 text-sm font-extrabold"><input type="checkbox" checked={form.isActive} onChange={(e) => setField("isActive", e.target.checked)} /> برنامه فعال باشد</label>
          <button disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary-600 px-5 text-sm font-extrabold text-white disabled:opacity-50"><Save size={16} /> {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}</button>
        </form>
      </div>
    </main>
  );
}
