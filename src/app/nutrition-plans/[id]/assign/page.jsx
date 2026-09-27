"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, UserPlus } from "lucide-react";

export default function AssignNutritionPlanPage({ params }) {
  const [id, setId] = useState(null);
  const [data, setData] = useState(null);
  const [memberId, setMemberId] = useState("");
  const [periodId, setPeriodId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.resolve(params).then(({ id: routeId }) => { setId(routeId); return fetch(`/api/nutrition-plans/${routeId}/assign`, { cache: "no-store" }); }).then(async (res) => { const json = await res.json(); if (!res.ok) throw new Error(json?.error || "دریافت اطلاعات اختصاص انجام نشد."); if (!cancelled) setData(json); }).catch((err) => !cancelled && setError(err.message)).finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [params]);

  const selectedMember = useMemo(() => data?.members?.find((member) => Number(member.id) === Number(memberId)) || null, [data, memberId]);

  function selectMember(value) { setMemberId(value); setPeriodId(""); setMessage(""); }

  async function assign(event) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try { const res = await fetch(`/api/nutrition-plans/${id}/assign`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memberId: Number(memberId), tuitionPeriodId: Number(periodId) }) }); const json = await res.json(); if (!res.ok) throw new Error(json?.error || "اختصاص برنامه انجام نشد."); setMessage("برنامه با موفقیت به شاگرد اختصاص داده شد."); } catch (err) { setError(err.message); } finally { setSaving(false); }
  }

  if (loading) return <div dir="rtl" className="p-10 text-center text-sm font-bold">در حال دریافت...</div>;
  return <main dir="rtl" className="min-h-screen bg-neutral-50 p-4 md:p-8"><div className="mx-auto max-w-4xl space-y-6"><Link href={`/nutrition-plans/${id}`} className="inline-flex items-center gap-2 text-xs font-bold text-neutral-500"><ArrowRight size={16}/>بازگشت</Link><section className="rounded-3xl bg-neutral-900 p-6 text-white"><div className="text-xs text-white/50">اختصاص برنامه غذایی</div><h1 className="mt-2 text-2xl font-black">{data?.template?.title}</h1><p className="mt-2 text-sm text-white/60">نسخه مستقل برای شاگرد ساخته می‌شود و تغییرات بعدی قالب اصلی روی آن اعمال نمی‌شود.</p></section>{error && <div className="rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-700">{error}</div>}{message && <div className="rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">{message}</div>}<form onSubmit={assign} className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm space-y-5"><label className="block space-y-2"><span className="text-xs font-black">شاگرد</span><select className="h-12 w-full rounded-xl border border-neutral-200 px-3 text-sm outline-none" value={memberId} onChange={(e) => selectMember(e.target.value)}><option value="">انتخاب شاگرد</option>{data?.members?.map((member) => <option key={member.id} value={member.id}>{member.firstname} {member.lastname} — {member.nationalCode}</option>)}</select></label><label className="block space-y-2"><span className="text-xs font-black">دوره شهریه فعال</span><select className="h-12 w-full rounded-xl border border-neutral-200 px-3 text-sm outline-none" value={periodId} onChange={(e) => setPeriodId(e.target.value)} disabled={!selectedMember}><option value="">انتخاب دوره</option>{selectedMember?.tuitionPeriods?.map((period) => <option key={period.id} value={period.id}>{period.class?.title || "بدون کلاس"} — تا {new Date(period.endDate).toLocaleDateString("fa-IR")}</option>)}</select></label>{selectedMember && !selectedMember.tuitionPeriods?.length && <div className="rounded-xl bg-amber-50 p-4 text-xs font-bold text-amber-700">این شاگرد دوره شهریه فعال ندارد.</div>}<button disabled={saving || !memberId || !periodId} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary-600 px-5 text-sm font-black text-white"><UserPlus size={16}/>{saving ? "در حال اختصاص..." : "اختصاص برنامه"}</button></form></div></main>;
}
