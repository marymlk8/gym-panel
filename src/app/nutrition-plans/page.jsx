"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, Pencil, Plus, Trash2, UserPlus } from "lucide-react";
import { durationLabel } from "@/lib/nutrition/nutritionPlan";

export default function NutritionPlansPage() {
  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("true");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (active) params.set("active", active);
      const res = await fetch(`/api/nutrition-plans?${params}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "دریافت برنامه‌ها انجام نشد.");
      setPlans(Array.isArray(data) ? data : []);
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);

    return () => clearTimeout(timer);
  }, [active]);

  async function removePlan(id) {
    if (!window.confirm("این برنامه غذایی حذف شود؟")) return;
    const res = await fetch(`/api/nutrition-plans/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return setError(data?.error || "حذف برنامه انجام نشد.");
    setPlans((prev) => prev.filter((plan) => Number(plan.id) !== Number(id)));
  }

  return (
    <main dir="rtl" className="min-h-screen bg-neutral-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4"><div><h1 className="text-2xl font-black text-neutral-900">برنامه‌های غذایی</h1><p className="mt-1 text-xs font-medium text-neutral-400">قالب‌های غذایی مربی و برنامه‌های قابل اختصاص به شاگرد.</p></div><Link href="/nutrition-plans/new" className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary-600 px-4 text-sm font-black text-white"><Plus size={17}/> برنامه جدید</Link></div>
        <div className="flex flex-wrap gap-2 rounded-2xl border border-neutral-200 bg-white p-3"><input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} className="h-10 min-w-[240px] flex-1 rounded-xl border border-neutral-200 px-3 text-sm outline-none" placeholder="جستجوی عنوان..."/><button onClick={load} className="h-10 rounded-xl bg-neutral-900 px-4 text-xs font-black text-white">جستجو</button>{[["true","فعال"],["false","غیرفعال"],["","همه"]].map(([value,label]) => <button key={value} onClick={() => setActive(value)} className={`h-10 rounded-xl px-4 text-xs font-black ${active === value ? "bg-primary-50 text-primary-700" : "bg-neutral-100 text-neutral-500"}`}>{label}</button>)}</div>
        {error && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{error}</div>}
        {loading ? <div className="py-16 text-center text-sm font-bold text-neutral-400">در حال دریافت...</div> : plans.length === 0 ? <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-12 text-center text-sm font-bold text-neutral-400">برنامه‌ای پیدا نشد.</div> : <div className="grid gap-4 lg:grid-cols-2">{plans.map((plan) => { const days = plan.days?.length || 0; const meals = plan.days?.reduce((n,d) => n + (d.meals?.length || 0), 0) || 0; const items = plan.days?.reduce((n,d) => n + (d.meals || []).reduce((m,meal) => m + (meal.items?.length || 0), 0), 0) || 0; return <article key={plan.id} className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-black">{plan.title}</h2><p className="mt-1 text-xs text-neutral-400">مربی: {plan.coach ? `${plan.coach.firstname} ${plan.coach.lastname}` : "—"}</p></div><span className={`rounded-lg px-2 py-1 text-[10px] font-black ${plan.isActive ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>{plan.isActive ? "فعال" : "غیرفعال"}</span></div><div className="mt-4 grid grid-cols-3 gap-2"><div className="rounded-xl bg-neutral-50 p-3 text-center"><div className="text-xs font-black">{durationLabel(plan.duration)}</div><div className="mt-1 text-[10px] text-neutral-400">مدت</div></div><div className="rounded-xl bg-neutral-50 p-3 text-center"><div className="text-xs font-black">{days}</div><div className="mt-1 text-[10px] text-neutral-400">روز</div></div><div className="rounded-xl bg-neutral-50 p-3 text-center"><div className="text-xs font-black">{items}</div><div className="mt-1 text-[10px] text-neutral-400">ماده</div></div></div><div className="mt-4 flex flex-wrap gap-2"><Link href={`/nutrition-plans/${plan.id}`} className="inline-flex h-9 items-center gap-1 rounded-lg border border-neutral-200 px-3 text-xs font-bold"><Eye size={14}/>مشاهده</Link><Link href={`/nutrition-plans/${plan.id}/edit`} className="inline-flex h-9 items-center gap-1 rounded-lg border border-neutral-200 px-3 text-xs font-bold"><Pencil size={14}/>ویرایش</Link><Link href={`/nutrition-plans/${plan.id}/assign`} className="inline-flex h-9 items-center gap-1 rounded-lg bg-primary-600 px-3 text-xs font-bold text-white"><UserPlus size={14}/>اختصاص</Link><button onClick={() => removePlan(plan.id)} className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 px-3 text-xs font-bold text-red-600"><Trash2 size={14}/>حذف</button></div><div className="mt-3 text-[10px] font-bold text-neutral-400">{meals} وعده • {plan._count?.memberPlans || 0} اختصاص</div></article>; })}</div>}
      </div>
    </main>
  );
}
