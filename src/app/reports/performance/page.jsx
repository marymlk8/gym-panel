"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const fmt = (n) => Number(n || 0).toLocaleString("fa-IR");
const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function rateColor(r) {
  if (r >= 80) return "bg-emerald-600";
  if (r >= 60) return "bg-amber-500";
  return "bg-rose-600";
}

function RateBar({ value }) {
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <div className="h-1.5 flex-1 rounded-full bg-slate-200">
        <div className={`h-1.5 rounded-full ${rateColor(value)}`} style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
      <span className="w-12 text-xs tabular-nums text-slate-700">{fmt(value)}٪</span>
    </div>
  );
}

function SortHeader({ k, sort, onSort, children }) {
  return (
    <th className="px-3 py-2 text-start font-medium">
      <button onClick={() => onSort(k)} className="inline-flex items-center gap-1 hover:text-slate-900 focus-visible:outline focus-visible:outline-2">
        {children}
        {sort.key === k && <span aria-hidden>{sort.dir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </th>
  );
}

function Stat({ label, value }) {
  return (
    <div className="flex-1 min-w-[130px] border-s border-slate-200 ps-4 first:border-s-0 first:ps-0">
      <div className="text-2xl font-bold text-slate-900 tabular-nums">{value}</div>
      <div className="mt-1 text-sm text-slate-500">{label}</div>
    </div>
  );
}

export default function PerformanceReportPage() {
  const today = new Date();
  const [start, setStart] = useState(ymd(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [end, setEnd] = useState(ymd(today));
  const [coachId, setCoachId] = useState("");
  const [classId, setClassId] = useState("");
  const [view, setView] = useState("coach");
  const [sort, setSort] = useState({ key: "attendanceRate", dir: "desc" });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // end را تا پایان روز می‌بریم تا حضورِ امروز هم شمرده شود
      const qs = new URLSearchParams({ start, end: `${end}T23:59:59.999` });
      const res = await fetch(`/api/reports/performance?${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در دریافت گزارش.");
      setData(json);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [start, end]);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      setLoading(true);
      setError("");
      try {
        const qs = new URLSearchParams({ start, end: end + "T23:59:59.999" });
        const res = await fetch("/api/reports/performance?" + qs);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "خطا در دریافت گزارش.");
        if (!cancelled) setData(json);
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [start, end]);

  const rows = useMemo(() => {
    if (!data) return [];
    let list = view === "coach" ? data.byCoach : data.byClass;
    if (coachId) list = list.filter((r) => String(r.coachId) === coachId);
    if (view === "class" && classId) list = list.filter((r) => String(r.classId) === classId);
    const val = (r) => (sort.key === "average" ? r.average?.score ?? -1 : r[sort.key] ?? 0);
    return [...list].sort((a, b) => (sort.dir === "asc" ? val(a) - val(b) : val(b) - val(a)));
  }, [data, view, coachId, classId, sort]);

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));

   const input = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700";

  return (
    <main dir="rtl" className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">گزارش عملکرد</h1>
        <p className="mt-1 text-sm text-slate-500">حضور، ارزیابی و درآمد مربیان و کلاس‌ها در بازه‌ی انتخابی</p>
      </header>

      <section className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">از تاریخ</span>
          <input type="date" value={start} max={end} onChange={(e) => setStart(e.target.value)} className={input} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">تا تاریخ</span>
          <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={input} />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-slate-600">مربی</span>
          <select value={coachId} onChange={(e) => setCoachId(e.target.value)} className={input}>
            <option value="">همه‌ی مربیان</option>
            {data?.filters.coaches.map((c) => (
              <option key={c.id} value={c.id}>{`${c.firstname || ""} ${c.lastname || ""}`.trim() || "بدون نام"}</option>
            ))}
          </select>
        </label>
        {view === "class" && (
          <label className="text-sm">
            <span className="mb-1 block text-slate-600">کلاس</span>
            <select value={classId} onChange={(e) => setClassId(e.target.value)} className={input}>
              <option value="">همه‌ی کلاس‌ها</option>
              {data?.filters.classes
                .filter((c) => !coachId || String(c.coachId) === coachId)
                .map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
            </select>
          </label>
        )}
      </section>

      {error && (
        <div role="alert" className="flex items-center justify-between rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
          <button onClick={load} className="font-medium underline">تلاش دوباره</button>
        </div>
      )}

      {data && (
        <section className="flex flex-wrap gap-4 rounded-lg border border-slate-200 p-5">
          <Stat label="مربی" value={fmt(data.summary.coaches)} />
          <Stat label="کلاس" value={fmt(data.summary.classes)} />
          <Stat label="جلسه‌ی ثبت‌شده" value={fmt(data.summary.sessions)} />
          <Stat label="ارزیابی" value={fmt(data.summary.evaluations)} />
          <Stat label="درآمد (تومان)" value={fmt(data.summary.revenue)} />
        </section>
      )}

      <section aria-busy={loading}>
        <div role="tablist" className="mb-3 inline-flex rounded-md border border-slate-300 p-0.5 text-sm">
          {[["coach", "به تفکیک مربی"], ["class", "به تفکیک کلاس"]].map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={view === k}
              onClick={() => setView(k)}
              className={`rounded px-4 py-1.5 ${view === k ? "bg-emerald-700 text-white" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className={`overflow-x-auto rounded-lg border border-slate-200 ${loading ? "opacity-50" : ""}`}>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 text-start font-medium">{view === "coach" ? "مربی" : "کلاس"}</th>
                {view === "class" && <th className="px-3 py-2 text-start font-medium">مربی</th>}
                {view === "coach" && <SortHeader k="classes" sort={sort} onSort={toggleSort}>کلاس‌ها</SortHeader>}
                <SortHeader k="attendanceRate" sort={sort} onSort={toggleSort}>نرخ حضور</SortHeader>
                <SortHeader k="evaluations" sort={sort} onSort={toggleSort}>ارزیابی‌ها</SortHeader>
                <SortHeader k="average" sort={sort} onSort={toggleSort}>میانگین نمره</SortHeader>
                <SortHeader k="revenue" sort={sort} onSort={toggleSort}>درآمد (تومان)</SortHeader>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={view === "coach" ? r.coachId : r.classId} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-medium text-slate-900">{view === "coach" ? r.coachName : r.className}</td>
                  {view === "class" && <td className="px-3 py-2.5 text-slate-600">{r.coachName}</td>}
                  {view === "coach" && <td className="px-3 py-2.5 tabular-nums">{fmt(r.classes)}</td>}
                  <td className="px-3 py-2.5">
                    <RateBar value={r.attendanceRate} />
                    <div className="mt-0.5 text-xs text-slate-400">{fmt(r.attendance)} از {fmt(r.expected)} جلسه</div>
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{fmt(r.evaluations)}</td>
                  <td className="px-3 py-2.5">
                    {r.average ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="rounded bg-slate-900 px-1.5 py-0.5 text-xs font-bold text-white" dir="ltr">{r.average.label}</span>
                        <span className="text-xs text-slate-500 tabular-nums">{fmt(r.average.score)}</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{fmt(r.revenue)}</td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-slate-500">
                    در این بازه داده‌ای ثبت نشده. بازه‌ی تاریخ یا فیلترها را تغییر دهید.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
