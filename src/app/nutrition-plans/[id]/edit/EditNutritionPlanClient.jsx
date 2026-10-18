"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Save } from "lucide-react";
import { VisibilityPicker } from "@/components/plans/PlanVisibility";
import { PlanPriceFields, planPriceFromRecord, planPricePayload } from "@/components/plans/PlanPriceFields";
import { useSession } from "next-auth/react";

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

const inputClass = "ui-field h-11 w-full px-3 text-sm";

export default function EditNutritionPlanClient({ id }) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    isActive: true,
    visibility: "PRIVATE",
    targetCalories: "",
    targetProtein: "",
    targetCarbs: "",
    targetFat: "",
    targetFiber: "",
  });
  const { data: session } = useSession();
  const isCoachUser = session?.user?.role === "COACH";
  const [price, setPrice] = useState({ isFree: false, price: "" });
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
          setPrice(planPriceFromRecord(data));
          setForm({
            title: data.title || "",
            description: data.description || "",
            isActive: Boolean(data.isActive),
            visibility: data.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE",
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
          ...(isCoachUser ? {} : planPricePayload(price)),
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
        targetCalories: toFieldString(data.targetCalories),
        targetProtein: toFieldString(data.targetProtein),
        targetCarbs: toFieldString(data.targetCarbs),
        targetFat: toFieldString(data.targetFat),
        targetFiber: toFieldString(data.targetFiber),
      });
      setPrice(planPriceFromRecord(data));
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
        {error && <div className="rounded-2xl border border-danger-200 bg-danger-50 p-4 text-sm font-bold text-danger-700">{error}</div>}
        {message && <div className="rounded-2xl border border-success-200 bg-success-50 p-4 text-sm font-bold text-success-700">{message}</div>}
        <p className="rounded-2xl border border-border-soft bg-neutral-50 p-4 text-[11px] font-medium leading-6 text-neutral-500">
          این صفحه مربوط به «قالب» است و برای همه‌ی شاگردان مشترک است. کالری و ماکروی هر شاگرد از پرونده‌ی خود او
          (تب «بدن و تغذیه») محاسبه می‌شود و هنگام اختصاص برنامه با میانگین این قالب مقایسه می‌شود.
        </p>
        <form onSubmit={save} className="ui-card space-y-5 p-6">
          <VisibilityPicker value={form.visibility} onChange={(value) => setField("visibility", value)} disabled={saving} />
          {!isCoachUser && <PlanPriceFields value={price} onChange={setPrice} disabled={saving} />}
          <label className="block space-y-2"><span className="text-xs font-extrabold">عنوان برنامه</span><input required className={inputClass} value={form.title} onChange={(e) => setField("title", e.target.value)} /></label>
          <label className="block space-y-2"><span className="text-xs font-extrabold">توضیحات</span><textarea className="ui-field min-h-28 w-full p-3 text-sm" value={form.description} onChange={(e) => setField("description", e.target.value)} /></label>

          <div className="space-y-2">
            <span className="text-xs font-extrabold">هدف روزانه‌ی مرجع قالب (اختیاری)</span>
            <p className="text-[11px] text-neutral-400">
              فقط یک مقدار مرجع برای این الگو است (مثلاً «الگوی ۱۸۰۰ کالری»). هنگام اختصاص، هدف واقعی هر شاگرد جدا تعیین می‌شود. اگر خالی بگذارید، میانگین واقعی قالب به‌عنوان پیشنهاد اولیه استفاده می‌شود.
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
          <button disabled={saving} className="ui-btn ui-btn-primary inline-flex h-11 items-center gap-2 px-5 text-sm"><Save size={16} /> {saving ? "در حال ذخیره..." : "ذخیره تغییرات"}</button>
        </form>
      </div>
    </main>
  );
}
