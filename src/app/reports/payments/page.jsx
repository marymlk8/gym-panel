"use client";

import { useEffect, useMemo, useState } from "react";
import moment from "moment-jalaali";
import { formatPersianNumber, formatPersianDate } from "@/lib/formatters";
import { monthLabel } from "@/lib/financeUi";
import { BarChart3, CalendarDays, CreditCard, Filter, GraduationCap, Printer, RotateCcw, Search, Tag, Users, WalletCards } from "lucide-react";

moment.loadPersian({ dialect: "persian-modern" });

const quickFilters = [
  ["thisMonth", "این ماه"], ["lastMonth", "ماه قبل"], ["last3Months", "۳ ماه اخیر"],
  ["last6Months", "۶ ماه اخیر"], ["thisYear", "امسال"], ["custom", "بازه دلخواه"],
];
const methods = { CASH: "نقدی", POS: "کارتخوان", ONLINE: "آنلاین" };
const classTypes = { PRIVATE: "خصوصی", GROUP: "گروه" };
const money = (v) => formatPersianNumber(v || 0);
const date = (v) => v ? formatPersianDate(v) : "—";

function rangeFor(id) {
  const now = moment();
  if (id === "thisMonth") return [now.clone().startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "lastMonth") { const m = now.clone().subtract(1, "jMonth"); return [m.clone().startOf("jMonth"), m.clone().endOf("jMonth")]; }
  if (id === "last3Months") return [now.clone().subtract(2, "jMonth").startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "last6Months") return [now.clone().subtract(5, "jMonth").startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "thisYear") return [now.clone().startOf("jYear"), now.clone().endOf("jYear")];
  return null;
}

export default function PaymentReportPage() {
  const [quick, setQuick] = useState("thisMonth");
  const initialRange = rangeFor("thisMonth");
  const [start, setStart] = useState(initialRange[0].format("jYYYY/jMM/jDD")); const [end, setEnd] = useState(initialRange[1].format("jYYYY/jMM/jDD"));
  const [coachId, setCoachId] = useState(""); const [classId, setClassId] = useState("");
  const [classType, setClassType] = useState(""); const [paymentMethod, setPaymentMethod] = useState("");
  const [coachs, setCoachs] = useState([]); const [classes, setClasses] = useState([]);
  const [report, setReport] = useState(null); const [loading, setLoading] = useState(false); const [error, setError] = useState("");

  useEffect(() => {
    const load = async (url) => {
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "خطا در دریافت فیلترها.");
      return data;
    };
    Promise.all([load("/api/coaches"), load("/api/classes")])
      .then(([t, c]) => { setCoachs(Array.isArray(t) ? t : t.coaches || t.coachs || []); setClasses(Array.isArray(c) ? c : c.classes || []); })
      .catch((e) => setError(e.message || "خطا در دریافت فیلترها."));
  }, []);

  function chooseQuick(id) { setQuick(id); if (id !== "custom") { const r = rangeFor(id); setStart(r[0].format("jYYYY/jMM/jDD")); setEnd(r[1].format("jYYYY/jMM/jDD")); } }

  async function submit(e) {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const s = moment(start, "jYYYY/jMM/jDD", true), en = moment(end, "jYYYY/jMM/jDD", true);
      if (!s.isValid() || !en.isValid()) throw new Error("فرمت تاریخ نادرست است.");
      if (s.isAfter(en, "day")) throw new Error("تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد.");
      const p = new URLSearchParams({ start: s.startOf("day").toISOString(), end: en.endOf("day").toISOString() });
      if (coachId) p.set("coachId", coachId); if (classId) p.set("classId", classId); if (classType) p.set("classType", classType); if (paymentMethod) p.set("paymentMethod", paymentMethod);
      const res = await fetch(`/api/reports/payments?${p}`); const data = await res.json(); if (!res.ok) throw new Error(data.error || "خطا در دریافت گزارش."); setReport(data);
    } catch (e) { setError(e.message || "خطا در دریافت گزارش."); } finally { setLoading(false); }
  }

  function reset() { const r = rangeFor("thisMonth"); setQuick("thisMonth"); setStart(r[0].format("jYYYY/jMM/jDD")); setEnd(r[1].format("jYYYY/jMM/jDD")); setCoachId(""); setClassId(""); setClassType(""); setPaymentMethod(""); setReport(null); setError(""); }

  const summary = report?.summary || {}; const payments = report?.payments || [];
  const classRows = payments.filter(p => p.kind !== "PLAN"); const planRows = payments.filter(p => p.kind === "PLAN");
  const selectedCoach = useMemo(() => coachs.find(x => String(x.id) === String(coachId)), [coachs, coachId]);
  const selectedClass = useMemo(() => classes.find(x => String(x.id) === String(classId)), [classes, classId]);

  return <main dir="rtl" className="min-h-screen bg-neutral-50 px-4 py-8 sm:px-6 lg:px-8">
    <div className="print-report-content mx-auto max-w-7xl space-y-6">
      <header className="print-report-header rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div><div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-50 text-primary-600"><WalletCards size={22}/></span><div><h1 className="text-xl font-extrabold text-neutral-900">گزارش مالی</h1><p className="mt-1 text-xs font-medium text-neutral-400">گزارش پرداخت‌ها و درآمد بر اساس داده‌های ثبت‌شده</p></div></div></div>
          {report && <div className="no-print flex items-center gap-2"><div className="rounded-2xl bg-neutral-50 px-4 py-3 text-xs text-neutral-500"><b className="text-neutral-700">{start}</b> تا <b className="text-neutral-700">{end}</b></div><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-neutral-900 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-neutral-800"><Printer size={16}/> چاپ / PDF</button></div>}
        </div>
      </header>

      <form onSubmit={submit} className="no-print rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center gap-2"><Filter size={18} className="text-primary-600"/><h2 className="font-extrabold text-neutral-800">فیلتر گزارش</h2></div>
        <div className="mb-5 flex flex-wrap gap-2">{quickFilters.map(([id,label]) => <button key={id} type="button" onClick={() => chooseQuick(id)} className={`rounded-xl border px-4 py-2.5 text-xs font-bold transition ${quick === id ? "border-primary-600 bg-primary-600 text-white" : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"}`}>{label}</button>)}</div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Select label="مربی" value={coachId} onChange={setCoachId} options={coachs.map(t => [t.id, `${t.firstname || ""} ${t.lastname || ""}`.trim() || "بدون نام"])} empty="همه مربیان" />
          <Select label="کلاس" value={classId} onChange={setClassId} options={classes.map(c => [c.id, c.title || "بدون عنوان"])} empty="همه کلاس‌ها" />
          <Select label="نوع کلاس" value={classType} onChange={setClassType} options={Object.entries(classTypes)} empty="همه انواع" />
          <Select label="روش پرداخت" value={paymentMethod} onChange={setPaymentMethod} options={Object.entries(methods)} empty="همه روش‌ها" />
        </div>
        {quick === "custom" && <div className="mt-4 grid grid-cols-1 gap-4 rounded-2xl bg-neutral-50 p-4 md:grid-cols-2"><DateInput label="از تاریخ" value={start} setValue={setStart}/><DateInput label="تا تاریخ" value={end} setValue={setEnd}/></div>}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row"><button disabled={loading} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-primary-700 disabled:opacity-60"><Search size={17}/>{loading ? "در حال دریافت..." : "نمایش گزارش"}</button><button type="button" onClick={reset} className="inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-100 px-5 py-3 text-sm font-bold text-neutral-700 hover:bg-neutral-200"><RotateCcw size={16}/> پاک کردن فیلترها</button></div>
        {error && <div className="mt-4 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm font-bold text-danger-600">{error}</div>}
      </form>

      {report && payments.length === 0 && <Empty/>}
      {payments.length > 0 && <>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Kpi icon={WalletCards} label="مجموع پرداخت‌ها" value={money(summary.totalAmount)} unit="تومان"/>
          <Kpi icon={Tag} label="مجموع تخفیف‌ها" value={money(summary.totalDiscount)} unit={`${money(summary.discountedCount)} پرداخت با تخفیف · قبل از تخفیف: ${money(summary.grossAmount)} تومان`}/>
          <Kpi icon={Users} label="تخفیف بر عهده‌ی مربیان" value={money(summary.totalCoachDiscount)} unit="تومان (از سهم مربی)"/>
          <Kpi icon={BarChart3} label="تخفیف بر عهده‌ی آموزشگاه" value={money(summary.totalClubDiscount)} unit="تومان (از سهم آموزشگاه)"/>
          <Kpi icon={Users} label="سهم مربیان" value={money(summary.totalCoachShare)} unit="تومان (بعد از کسر تخفیف‌های بر عهده‌ی مربی)"/>
          <Kpi icon={BarChart3} label="سهم آموزشگاه" value={money(summary.totalClubShare)} unit="تومان (جمع پرداخت‌ها منهای سهم مربیان)"/>
          <Kpi icon={CreditCard} label="تعداد تراکنش" value={money(summary.paymentCount)} unit="تراکنش"/>
          <Kpi icon={GraduationCap} label="میانگین پرداخت" value={money(summary.averagePayment)} unit="تومان"/>
        </div>

        {(summary.legacyPaymentCount > 0 || summary.undefinedShareItemCount > 0) && <div className="rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-xs font-bold leading-6 text-warning-800">
          {summary.legacyPaymentCount > 0 && <p>{money(summary.legacyPaymentCount)} پرداخت قدیمی (قبل از ثبت ریز اقلام) در این بازه هست؛ سهم مربی برای آن‌ها ثبت نشده و صفر حساب شده است.</p>}
          {summary.undefinedShareItemCount > 0 && <p>{money(summary.undefinedShareItemCount)} ردیف پرداخت هنگام ثبت، درصد سهم مربی نداشته‌اند (در پروفایل مربی تعریف نشده بود)؛ سهم مربی برای آن‌ها صفر حساب شده است.</p>}
        </div>}

        <Section title="درآمد به تفکیک نوع" icon={WalletCards}><div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{Object.values(summary.byType || {}).map(t => <div key={t.type} className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4"><div className="text-xs font-bold text-neutral-500">{t.label}</div><div className="mt-2 text-lg font-extrabold text-neutral-800">{money(t.amount)} <span className="text-[11px] font-bold text-neutral-400">تومان</span></div><div className="mt-1 text-[11px] font-medium text-neutral-400">{money(t.count)} ردیف · سهم مربی: {money(t.coachShare)}</div></div>)}</div></Section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Section title="روند درآمد" icon={BarChart3}>{(summary.revenueTrend || []).length ? <div className="space-y-3">{summary.revenueTrend.map(x => { const max = Math.max(...summary.revenueTrend.map(y => y.amount), 1); return <div key={x.key}><div className="mb-1 flex justify-between text-xs font-bold text-neutral-500"><span>{monthLabel(x.key)}</span><span>{money(x.amount)} تومان</span></div><div className="h-2 rounded-full bg-neutral-100"><div className="h-2 rounded-full bg-primary-500" style={{width:`${Math.max(2, Math.round(x.amount/max*100))}%`}}/></div></div>})}</div> : <Muted>داده‌ای برای روند وجود ندارد.</Muted>}</Section>
          <Section title="روش‌های پرداخت" icon={CreditCard}><div className="grid grid-cols-3 gap-3">{Object.entries(methods).map(([key,label]) => <div key={key} className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4 text-center"><div className="text-xs font-bold text-neutral-500">{label}</div><div className="mt-2 text-lg font-extrabold text-neutral-800">{money(summary.paymentMethods?.[key]?.amount)}</div><div className="mt-1 text-[11px] text-neutral-400">{money(summary.paymentMethods?.[key]?.count)} تراکنش</div></div>)}</div></Section>
        </div>

        {(summary.byDiscountCode || []).length > 0 && <Section title="کدهای تخفیف استفاده‌شده" icon={Tag}><div className="overflow-x-auto"><table className="w-full text-right text-sm"><thead><tr className="border-b border-neutral-200 text-xs text-neutral-400"><th className="px-3 py-3">کد</th><th className="px-3 py-3">مالک کد</th><th className="px-3 py-3">بر عهده</th><th className="px-3 py-3">تعداد استفاده</th><th className="px-3 py-3">مجموع تخفیف</th><th className="px-3 py-3">سهم مربی</th><th className="px-3 py-3">سهم آموزشگاه</th></tr></thead><tbody>{summary.byDiscountCode.map(r => <tr key={r.code} className="border-b border-neutral-100 last:border-0"><td className="px-3 py-3 font-extrabold text-neutral-700" dir="ltr">{r.code}</td><td className="px-3 py-3 text-neutral-600">{r.ownerCoachName ? <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-700">مربی: {r.ownerCoachName}</span> : <span className="text-[11px] text-neutral-400">عمومی (آموزشگاه)</span>}</td><td className="px-3 py-3 text-neutral-600">{{CLUB:"آموزشگاه",COACH:"مربی",SHARED:`مشترک (مربی ${money(r.coachSharePercent)}٪)`}[r.bearer] || "آموزشگاه"}</td><td className="px-3 py-3 text-neutral-600">{money(r.usageCount)}</td><td className="px-3 py-3 font-extrabold text-success-700">{money(r.totalDiscount)} تومان</td><td className="px-3 py-3 text-neutral-600">{money(r.coachDiscount)}</td><td className="px-3 py-3 text-neutral-600">{money(r.clubDiscount)}</td></tr>)}</tbody></table></div></Section>}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <RankSection title="درآمد مربیان" rows={summary.byCoach || []} name="coachName"/>
          <RankSection title="درآمد کلاس‌ها" rows={summary.byClass || []} name="className" sub="coachName"/>
        </div>

        <Section title="جدول شهریه‌ها (کلاس)" icon={GraduationCap}><SubTotals s={summary.sections?.class} showDiscount/>{classRows.length === 0 ? <Muted>شهریه‌ای در این بازه ثبت نشده است.</Muted> : <div className="overflow-x-auto"><table className="w-full min-w-[950px] text-right text-sm"><thead><tr className="border-b border-neutral-200 text-xs text-neutral-400"><th className="px-3 py-3">تاریخ</th><th className="px-3 py-3">شاگرد</th><th className="px-3 py-3">کلاس</th><th className="px-3 py-3">مربی</th><th className="px-3 py-3">نوع</th><th className="px-3 py-3">روش</th><th className="px-3 py-3">تخفیف</th><th className="px-3 py-3">سهم مربی</th><th className="px-3 py-3">مبلغ پرداختی</th></tr></thead><tbody>{classRows.map(p => <tr key={p.id} className="border-b border-neutral-100 last:border-0"><td className="px-3 py-3 text-neutral-500">{date(p.paidAt)}</td><td className="px-3 py-3 font-bold text-neutral-700">{p.memberName}</td><td className="px-3 py-3 text-neutral-600">{p.className || "—"}</td><td className="px-3 py-3 text-neutral-600">{p.coachName}</td><td className="px-3 py-3">{p.classTypeLabel || "—"}</td><td className="px-3 py-3">{p.paymentMethodLabel || "—"}</td><td className="px-3 py-3">{p.discountAmount > 0 ? <div><span className="font-extrabold text-success-700">{money(p.discountAmount)} تومان</span>{p.discountCode && <span dir="ltr" className="mr-2 inline-block rounded-md bg-success-50 px-1.5 py-0.5 text-[11px] font-extrabold text-success-700">{p.discountCode}</span>}{p.discountCode && <span className={`mr-1 inline-block rounded-md px-1.5 py-0.5 text-[11px] font-extrabold ${p.discountCodeOwnerName ? "bg-amber-50 text-amber-700" : "bg-neutral-100 text-neutral-500"}`}>{p.discountCodeOwnerName ? `اختصاصی ${p.discountCodeOwnerName}` : "عمومی"}</span>}<div className="mt-0.5 text-[11px] font-medium text-neutral-400">{p.discountCoachAmount > 0 ? `مربی ${money(p.discountCoachAmount)}` : ""}{p.discountCoachAmount > 0 && p.discountClubAmount > 0 ? " · " : ""}{p.discountClubAmount > 0 ? `آموزشگاه ${money(p.discountClubAmount)}` : ""}</div></div> : <span className="text-neutral-300">—</span>}</td><td className="px-3 py-3 font-bold text-primary-700">{(p.items || []).length ? `${money(p.coachShareAmount)} تومان` : <span className="text-neutral-300" title="پرداخت قدیمی؛ سهم ثبت نشده">—</span>}</td><td className="px-3 py-3 font-extrabold text-neutral-800">{money(p.amount)} تومان{(p.items || []).length > 1 && <div className="mt-0.5 space-y-0.5">{p.items.map(it => <div key={it.type} className="text-[11px] font-medium text-neutral-400">{it.label}: {money(it.amount)}</div>)}</div>}{p.discountAmount > 0 && <div className="mt-0.5 text-[11px] font-medium text-neutral-400 line-through">{money(p.originalAmount)}</div>}</td></tr>)}</tbody></table></div>}</Section>
        <Section title="جدول فروش برنامه‌های تمرینی و غذایی" icon={Tag}><SubTotals s={summary.sections?.plan}/>{planRows.length === 0 ? <Muted>فروش برنامه‌ای در این بازه ثبت نشده است.</Muted> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-right text-sm"><thead><tr className="border-b border-neutral-200 text-xs text-neutral-400"><th className="px-3 py-3">تاریخ</th><th className="px-3 py-3">شاگرد</th><th className="px-3 py-3">مربی</th><th className="px-3 py-3">برنامه‌ی خریداری‌شده</th><th className="px-3 py-3">روش</th><th className="px-3 py-3">سهم مربی</th><th className="px-3 py-3">سهم آموزشگاه</th><th className="px-3 py-3">مبلغ پرداختی</th></tr></thead><tbody>{planRows.map(p => <tr key={p.id} className="border-b border-neutral-100 last:border-0"><td className="px-3 py-3 text-neutral-500">{date(p.paidAt)}</td><td className="px-3 py-3 font-bold text-neutral-700">{p.memberName}</td><td className="px-3 py-3 text-neutral-600">{p.coachName}</td><td className="px-3 py-3">{(p.planItems || []).map(it => <div key={it.type} className="text-xs"><span className="font-bold text-neutral-500">{it.label}: </span>{it.title ? <span className="font-extrabold text-neutral-800">{it.title}</span> : <span className="font-bold text-warning-700">هنوز اختصاص نیافته</span>}</div>)}</td><td className="px-3 py-3">{p.paymentMethodLabel || "—"}</td><td className="px-3 py-3 font-bold text-primary-700">{money(p.coachShareAmount)} تومان</td><td className="px-3 py-3 text-neutral-600">{money(p.clubShareAmount)} تومان</td><td className="px-3 py-3 font-extrabold text-neutral-800">{p.amount === 0 ? "رایگان" : `${money(p.amount)} تومان`}</td></tr>)}</tbody></table></div>}</Section>
      </>}
    </div>
  </main>;
}

function Select({label,value,onChange,options,empty}) { return <label className="block"><span className="mb-2 block text-xs font-extrabold text-neutral-600">{label}</span><select value={value} onChange={e=>onChange(e.target.value)} className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-3 text-sm font-bold text-neutral-700 outline-none transition focus:border-primary-500 focus:bg-white"> <option value="">{empty}</option>{options.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label> }
function DateInput({label,value,setValue}) { return <label><span className="mb-2 block text-xs font-extrabold text-neutral-600">{label}</span><div className="relative"><CalendarDays size={17} className="absolute right-3 top-3.5 text-neutral-400"/><input dir="ltr" value={value} onChange={e=>setValue(e.target.value)} placeholder="1405/06/01" className="w-full rounded-xl border border-neutral-200 bg-white px-10 py-3 text-center text-sm font-bold outline-none focus:border-primary-500"/></div></label> }
function Kpi({icon:Icon,label,value,unit}) { return <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-neutral-400">{label}</p><p className="mt-2 text-lg font-extrabold text-neutral-800">{value}</p><p className="mt-1 text-[11px] text-neutral-400">{unit}</p></div><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600"><Icon size={19}/></span></div></div> }
function Section({title,icon:Icon,children}) { return <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-center gap-2"><span className="text-primary-600"><Icon size={18}/></span><h2 className="font-extrabold text-neutral-800">{title}</h2></div>{children}</section> }
function RankSection({title,rows,name,sub}) { return <Section title={title} icon={BarChart3}><div className="space-y-4">{rows.slice(0,8).map((r,i)=><div key={r.coachId || r.classId} className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-xs font-extrabold text-neutral-500">{i+1}</span><div className="min-w-0 flex-1"><div className="flex justify-between gap-3"><div className="truncate text-sm font-extrabold text-neutral-700">{r[name]}</div><div className="shrink-0 text-xs font-extrabold text-neutral-700">{money(r.totalAmount)} تومان</div></div>{sub && <div className="mt-1 text-[11px] text-neutral-400">{r[sub]} · {r.classTypeLabel || ""}</div>}{r.coachShare != null && <div className="mt-1 text-[11px] font-bold text-primary-700">سهم مربی: {money(r.coachShare)} · سهم آموزشگاه: {money(r.clubShare)} تومان</div>}{r.coachDiscount > 0 && <div className="mt-1 text-[11px] font-bold text-success-700">تخفیف بر عهده‌ی مربی: {money(r.coachDiscount)} تومان</div>}<div className="mt-2 h-1.5 rounded-full bg-neutral-100"><div className="h-1.5 rounded-full bg-primary-500" style={{width:`${Math.max(2,r.sharePercent || 0)}%`}}/></div></div></div>)}{!rows.length&&<Muted>داده‌ای وجود ندارد.</Muted>}</div></Section> }
function Empty(){return <div className="rounded-2xl border border-neutral-200 bg-white p-12 text-center shadow-sm"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400"><Search size={24}/></div><p className="mt-4 font-extrabold text-neutral-700">پرداختی با فیلترهای انتخاب‌شده پیدا نشد.</p><p className="mt-1 text-xs text-neutral-400">بازه زمانی یا فیلترهای گزارش را تغییر دهید.</p></div>}
function SubTotals({s,showDiscount}) { if (!s) return null; const cell = (label, value) => <div className="rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2.5"><div className="text-[11px] font-bold text-neutral-400">{label}</div><div className="mt-0.5 text-sm font-extrabold text-neutral-800">{value}</div></div>; return <div className={`mb-4 grid grid-cols-2 gap-3 ${showDiscount ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>{cell("تعداد", money(s.count))}{cell("مجموع مبلغ", `${money(s.totalAmount)} تومان`)}{showDiscount && cell("مجموع تخفیف", `${money(s.totalDiscount)} تومان`)}{cell("سهم مربیان", `${money(s.coachShare)} تومان`)}{cell("سهم آموزشگاه", `${money(s.clubShare)} تومان`)}</div> }
function Muted({children}){return <p className="py-6 text-center text-xs font-bold text-neutral-400">{children}</p>}
