"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";

export default function TuitionAlertsWidget({ alerts = [] }) {
  return (
    <section className="mt-8 overflow-hidden rounded-[28px] border border-neutral-200/80 bg-white p-6 shadow-sm sm:p-8" dir="rtl">
      <div className="flex items-center gap-3 border-b border-neutral-100 pb-4">
        <div className="rounded-2xl border border-warning-100 bg-warning-50 p-2.5 text-warning-600"><AlertTriangle className="h-5 w-5" /></div>
        <div>
          <h3 className="text-base font-black text-neutral-900 sm:text-lg">هشدار پرداخت‌ها</h3>
          <p className="mt-0.5 text-xs font-medium text-neutral-400">پرداخت‌هایی که نیاز به پیگیری دارند</p>
        </div>
      </div>
      {alerts.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm font-bold text-success-600"><CheckCircle2 className="h-5 w-5" /> موردی برای نمایش وجود ندارد.</div>
      ) : (
        <div className="mt-2 divide-y divide-neutral-100">
          {alerts.map((item, index) => {
            const expired = item.status === "EXPIRED";
            const noTuition = item.status === "NO_TUITION";
            const Icon = expired ? XCircle : noTuition ? AlertTriangle : Clock;
            const label = expired ? "سررسید گذشته" : noTuition ? "پرداخت ثبت نشده" : "نزدیک به اتمام";
            return <div key={item.id || index} className="flex items-center justify-between gap-4 px-3 py-3.5"><div className="flex items-center gap-3"><span className="flex items-center gap-1.5 rounded-xl bg-neutral-50 px-2.5 py-2 text-xs font-bold text-neutral-600"><Icon className="h-4 w-4" />{label}</span><div><div className="text-sm font-black text-neutral-900">{item.memberName || item.studentName || "شاگرد"}</div><div className="mt-0.5 text-xs text-neutral-400">کلاس: {item.classTitle || "—"}</div></div></div>{item.memberId || item.studentId ? <Link href={`/members/${item.memberId || item.studentId}`} className="rounded-xl bg-[var(--primary-soft)] px-3.5 py-2 text-xs font-bold text-[var(--primary)]">ثبت پرداخت</Link> : null}</div>;
          })}
        </div>
      )}
    </section>
  );
}
