"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, RefreshCw, UserRound } from "lucide-react";

export default function AttendanceAlertsWidget({ initialClasses = [] }) {
  const [classes, setClasses] = useState(initialClasses);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    await Promise.resolve();
    // Until the Gym attendance dashboard API is implemented, keep this widget
    // completely safe. It accepts future API data through initialClasses.
    if (initialClasses?.length) {
      setClasses(initialClasses);
      return;
    }
    setLoading(false);
  }, [initialClasses]);

  const pending = classes.filter((item) => item.status === "PENDING" && (item.members?.length || item.students?.length));

  return (
    <section className="mb-8 overflow-hidden rounded-[28px] border border-neutral-200/80 bg-white shadow-sm" dir="rtl">
      <div className="flex flex-col gap-4 border-b border-neutral-100 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="flex items-center gap-3">
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${pending.length ? "bg-danger-50 text-danger-600" : "bg-success-50 text-success-600"}`}>
            {pending.length ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
          </span>
          <div>
            <h2 className="text-sm font-black text-neutral-900 sm:text-base">هشدار حضور و غیاب امروز</h2>
            <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
              {pending.length ? "شاگردانی که هنوز حضورشان ثبت نشده است" : "موردی برای نمایش وجود ندارد"}
            </p>
          </div>
        </div>
        <button type="button" onClick={load} className="inline-flex w-fit items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-[10px] font-black text-neutral-500 transition hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]">
          <RefreshCw size={13} /> بروزرسانی
        </button>
      </div>

      {error ? (
        <div className="m-5 rounded-2xl border border-danger-100 bg-danger-50 px-4 py-3 text-xs font-bold text-danger-700">{error}</div>
      ) : loading ? (
        <div className="px-6 py-9 text-center text-xs font-bold text-neutral-400">در حال دریافت اطلاعات...</div>
      ) : pending.length === 0 ? (
        <div className="flex items-center justify-center gap-2 px-6 py-9 text-sm font-bold text-success-600"><CheckCircle2 size={20} /> همه موارد ثبت شده‌اند.</div>
      ) : (
        <div className="divide-y divide-neutral-100">
          {pending.map((item) => {
            const members = item.members || item.students || [];
            return (
              <div key={item.scheduleKey || item.classId} className="px-5 py-5 sm:px-7">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div><h3 className="text-sm font-black text-neutral-900">{item.classTitle}</h3><p className="mt-1 text-[11px] font-bold text-neutral-400">{item.startTime || "—"} تا {item.endTime || "—"} · مربی: {item.coachName || item.teacherName || "—"}</p></div>
                  <span className="text-[10px] font-bold text-danger-500">{members.length.toLocaleString("fa-IR")} شاگرد</span>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {members.map((member) => <Link key={member.id} href={`/members/${member.id}`} className="group flex items-center gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/70 px-3.5 py-3 transition hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)]"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-neutral-400 shadow-sm"><UserRound size={16} /></span><span className="truncate text-xs font-black text-neutral-800">{member.name || `${member.firstname || ""} ${member.lastname || ""}`.trim()}</span></Link>)}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
