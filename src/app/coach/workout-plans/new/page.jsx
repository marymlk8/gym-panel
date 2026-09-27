"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Save } from "lucide-react";
import Link from "next/link";
import { Button, Card, SectionHeader, Field, Input, Textarea } from "@/components/ui";

export default function NewWorkoutPlanPage() {
  const router = useRouter();
  const [form, setForm] = useState({ title: "", goal: "", description: "", daysPerWeek: "3", isActive: true });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/coach/workout-plans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "خطا در ذخیره برنامه");
      // برای افزودن روزها و تمرین‌ها (از جمله سوپرست/دراپ‌ست/تری‌ست) به ویرایشگر کامل برنامه هدایت می‌شویم
      router.push(`/workout-plans/${data.id}/edit`);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <div dir="rtl" className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3"><Link href="/coach/workout-plans" className="rounded-xl border border-border p-2 text-muted-foreground hover:text-foreground"><ArrowRight size={18} /></Link><div><h1 className="text-2xl font-black">ایجاد برنامه تمرینی</h1><p className="mt-1 text-sm text-muted-foreground">اطلاعات اصلی را ثبت کنید؛ در مرحله بعد روزها و تمرین‌ها (شامل سوپرست/دراپ‌ست/تری‌ست) را اضافه می‌کنید.</p></div></div>
      <Card>
        <SectionHeader eyebrow="NEW PLAN" title="اطلاعات برنامه" description="روزها و تمرین‌ها در مرحله بعد اضافه می‌شوند." />
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="عنوان برنامه" required><Input value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="مثلاً عضله‌سازی A" required /></Field>
            <Field label="هدف برنامه"><Input value={form.goal} onChange={(e) => update("goal", e.target.value)} placeholder="مثلاً عضله‌سازی" /></Field>
            <Field label="تعداد روز تمرین در هفته" required>
              <select
                value={form.daysPerWeek}
                onChange={(e) => update("daysPerWeek", e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none transition focus:border-primary-500"
              >
                {[3, 4, 5, 6].map((count) => (
                  <option key={count} value={count}>{count} روز در هفته</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="توضیحات"><Textarea value={form.description} onChange={(e) => update("description", e.target.value)} rows={5} placeholder="توضیحات کلی درباره این برنامه..." /></Field>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={form.isActive} onChange={(e) => update("isActive", e.target.checked)} /> برنامه فعال باشد</label>
          {error && <div className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm font-bold text-danger">{error}</div>}
          <div className="flex justify-end gap-3"><Button href="/coach/workout-plans" variant="secondary">انصراف</Button><Button type="submit" disabled={saving}><Save size={17} />{saving ? "در حال ذخیره..." : "ذخیره برنامه"}</Button></div>
        </form>
      </Card>
    </div>
  );
}
