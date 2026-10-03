"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, UserPlus } from "lucide-react";

export default function AssignNutritionPlanPage({ params }) {
  const [id, setId] = useState(null);
  const [data, setData] = useState(null);
  const [memberId, setMemberId] = useState("");
  const [periodId, setPeriodId] = useState("");
  // هشدار نرم: هزینه‌ی برنامه برای این دوره پرداخت نشده؛ کاربر می‌تواند آگاهانه ادامه دهد
  const [unpaidWarning, setUnpaidWarning] = useState(null);
  const [targetCalories, setTargetCalories] = useState("");
  const [targetProtein, setTargetProtein] = useState("");
  const [targetCarbs, setTargetCarbs] = useState("");
  const [targetFat, setTargetFat] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve(params).then(({ id: routeId }) => { setId(routeId); return fetch(`/api/nutrition-plans/${routeId}/assign`, { cache: "no-store" }); }).then(async (res) => { const json = await res.json(); if (!res.ok) throw new Error(json?.error || "دریافت اطلاعات اختصاص انجام نشد."); if (!cancelled) setData(json); }).catch((err) => !cancelled && setError(err.message)).finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [params]);

  const selectedMember = useMemo(() => data?.members?.find((member) => Number(member.id) === Number(memberId)) || null, [data, memberId]);

  useEffect(() => {
    if (!data?.members) return;
    const pre = Number(new URLSearchParams(window.location.search).get("memberId"));
    const found = data.members.find((m) => Number(m.id) === pre);
    if (!found) return;
    setMemberId(String(found.id));
    setLocked(true);
    if (found.tuitionPeriods?.length === 1) setPeriodId(String(found.tuitionPeriods[0].id));
  }, [data]);

  function selectMember(value) { setMemberId(value); setPeriodId(""); setMessage(""); setUnpaidWarning(null); }

  useEffect(() => {
    if (!data?.template) return;
    setTargetCalories(data.template.targetCalories ?? "");
    setTargetProtein(data.template.targetProtein ?? "");
    setTargetCarbs(data.template.targetCarbs ?? "");
    setTargetFat(data.template.targetFat ?? "");
  }, [data]);

  async function assign(event, confirmUnpaid = false) {
    event?.preventDefault?.(); setSaving(true); setError(""); setMessage(""); if (!confirmUnpaid) setUnpaidWarning(null);
    try { const res = await fetch(`/api/nutrition-plans/${id}/assign`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ memberId: Number(memberId), tuitionPeriodId: Number(periodId), targetCalories, targetProtein, targetCarbs, targetFat, ...(confirmUnpaid ? { confirmUnpaid: true } : {}) }) }); const json = await res.json(); if (res.status === 409 && json?.code === "PLAN_NOT_PAID") { setUnpaidWarning({ message: json.error, price: json.price }); return; } if (!res.ok) throw new Error(json?.error || "اختصاص برنامه انجام نشد."); setMessage("برنامه با موفقیت به شاگرد اختصاص داده شد."); } catch (err) { setError(err.message); } finally { setSaving(false); }
  }

  if (loading) return <div dir="rtl" className="p-10 text-center text-sm font-bold">در حال دریافت...</div>;
  return <main dir="rtl" className="min-h-screen bg-neutral-50 p-4 md:p-8"><div className="mx-auto max-w-4xl space-y-6"><Link href={`/nutrition-plans/${id}`} className="inline-flex items-center gap-2 text-xs font-bold text-neutral-500"><ArrowRight size={16}/>بازگشت</Link><section className="rounded-2xl bg-neutral-900 p-6 text-white"><div className="text-xs text-white/50">اختصاص برنامه غذایی</div><h1 className="mt-2 text-2xl font-extrabold">{data?.template?.title}</h1><p className="mt-2 text-sm text-white/60">نسخه مستقل برای شاگرد ساخته می‌شود و تغییرات بعدی قالب اصلی روی آن اعمال نمی‌شود.</p></section>{error && <div className="rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-700">{error}</div>}{message && <div className="rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">{message}</div>}{unpaidWarning && <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4"><p className="text-sm font-extrabold text-amber-900">هزینه‌ی این برنامه پرداخت نشده است</p><p className="mt-1 text-xs font-medium leading-6 text-amber-800">{unpaidWarning.message}</p><div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={saving} onClick={() => assign(null, true)} className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60">ادامه بدون دریافت هزینه</button><button type="button" onClick={() => setUnpaidWarning(null)} className="rounded-xl border border-amber-300 px-4 py-2 text-xs font-extrabold text-amber-800">انصراف</button></div></div>}<form onSubmit={assign} className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-5"><label className="block space-y-2"><span className="text-xs font-extrabold">شاگرد</span>{locked && selectedMember ? <div className="flex h-12 items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm font-bold"><span>{selectedMember.firstname} {selectedMember.lastname}{selectedMember.nationalCode ? ` — ${selectedMember.nationalCode}` : ""}</span><Link href={`/nutrition-plans/${id}/assign`} className="text-xs font-bold text-primary-600">تغییر شاگرد</Link></div> : <select className="h-12 w-full rounded-xl border border-neutral-200 px-3 text-sm outline-none" value={memberId} onChange={(e) => selectMember(e.target.value)}><option value="">انتخاب شاگرد</option>{data?.members?.map((member) => <option key={member.id} value={member.id}>{member.firstname} {member.lastname}{member.nationalCode ? ` — ${member.nationalCode}` : ""}</option>)}</select>}</label><label className="block space-y-2"><span className="text-xs font-extrabold">دوره شهریه فعال</span><select className="h-12 w-full rounded-xl border border-neutral-200 px-3 text-sm outline-none" value={periodId} onChange={(e) => setPeriodId(e.target.value)} disabled={!selectedMember}><option value="">انتخاب دوره</option>{selectedMember?.tuitionPeriods?.map((period) => <option key={period.id} value={period.id}>{period.class?.title || "خرید مستقل برنامه"} — تا {new Date(period.endDate).toLocaleDateString("fa-IR")}</option>)}</select></label><div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 space-y-3"><div><div className="text-xs font-extrabold">هدف تغذیه‌ای برنامه</div><p className="mt-1 text-[11px] leading-5 text-neutral-500">در لحظه اختصاص روی نسخه مستقل شاگرد ذخیره می‌شود و بعداً قابل ویرایش است. اگر قالب هدف داشته باشد، به‌صورت پیش‌فرض از قالب پر می‌شود.</p></div><div className="grid grid-cols-2 gap-3 md:grid-cols-4"><label className="space-y-1"><span className="text-[11px] font-bold text-neutral-500">کالری</span><input type="number" min="800" max="6000" value={targetCalories} onChange={(e) => setTargetCalories(e.target.value)} className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm font-bold" placeholder="اختیاری" /></label><label className="space-y-1"><span className="text-[11px] font-bold text-neutral-500">پروتئین (g)</span><input type="number" min="0" max="500" value={targetProtein} onChange={(e) => setTargetProtein(e.target.value)} className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm font-bold" placeholder="اختیاری" /></label><label className="space-y-1"><span className="text-[11px] font-bold text-neutral-500">کربوهیدرات (g)</span><input type="number" min="0" max="1000" value={targetCarbs} onChange={(e) => setTargetCarbs(e.target.value)} className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm font-bold" placeholder="اختیاری" /></label><label className="space-y-1"><span className="text-[11px] font-bold text-neutral-500">چربی (g)</span><input type="number" min="0" max="400" value={targetFat} onChange={(e) => setTargetFat(e.target.value)} className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm font-bold" placeholder="اختیاری" /></label></div></div>{selectedMember && !selectedMember.tuitionPeriods?.length && <div className="rounded-xl bg-amber-50 p-4 text-xs font-bold text-amber-700">این شاگرد دوره شهریه فعال ندارد.</div>}<button disabled={saving || !memberId || !periodId} className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary-600 px-5 text-sm font-extrabold text-white"><UserPlus size={16}/>{saving ? "در حال اختصاص..." : "اختصاص برنامه"}</button></form></div></main>;
}
