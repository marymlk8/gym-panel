"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, RefreshCw, UserRound } from "lucide-react";

export default function AttendanceAlertsWidget() {
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/attendances/pending", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok || data?.success === false) {
        throw new Error(data?.error || "خطا در دریافت هشدارهای حضور و غیاب");
      }

      setPending(Array.isArray(data?.pending) ? data.pending : []);
    } catch (err) {
      console.error("Attendance alerts error:", err);
      setPending([]);
      setError(err?.message || "خطا در دریافت هشدارهای حضور و غیاب");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();

    const interval = setInterval(() => {
      void load();
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [load]);

  const totalMembers = pending.reduce(
    (total, item) => total + (item.members?.length || 0),
    0
  );

  return (
    <section
      className="mb-8 overflow-hidden rounded-[28px] border border-neutral-200/80 bg-white shadow-sm"
      dir="rtl"
    >
      <div className="flex flex-col gap-4 border-b border-neutral-100 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              pending.length
                ? "bg-danger-50 text-danger-600"
                : "bg-success-50 text-success-600"
            }`}
          >
            {pending.length ? (
              <AlertTriangle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
          </span>

          <div>
            <h2 className="text-sm font-black text-neutral-900 sm:text-base">
              هشدار حضور و غیاب
            </h2>
            <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
              {pending.length
                ? `${pending.length.toLocaleString("fa-IR")} جلسه · ${totalMembers.toLocaleString("fa-IR")} شاگرد بدون ثبت حضور و غیاب`
                : "همه جلسات موردنیاز ثبت شده‌اند"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex w-fit items-center gap-2 rounded-xl border border-neutral-200 px-3 py-2 text-[10px] font-black text-neutral-500 transition hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          بروزرسانی
        </button>
      </div>

      {error ? (
        <div className="m-5 rounded-2xl border border-danger-100 bg-danger-50 px-4 py-3 text-xs font-bold text-danger-700">
          {error}
        </div>
      ) : loading ? (
        <div className="px-6 py-9 text-center text-xs font-bold text-neutral-400">
          در حال دریافت اطلاعات...
        </div>
      ) : pending.length === 0 ? (
        <div className="flex items-center justify-center gap-2 px-6 py-9 text-sm font-bold text-success-600">
          <CheckCircle2 size={20} />
          همه جلسات ثبت شده‌اند.
        </div>
      ) : (
        <div className="divide-y divide-neutral-100">
          {pending.map((item) => {
            const members = item.members || [];

            return (
              <div
                key={item.scheduleKey}
                className="px-5 py-5 sm:px-7"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-sm font-black text-neutral-900">
                      {item.classTitle}
                    </h3>
                    <p className="mt-1 text-[11px] font-bold text-neutral-400">
                      {item.dateLabel} · {item.startTime || "—"} تا{" "}
                      {item.endTime || "—"} · مربی: {item.coachName || "—"}
                    </p>
                  </div>

                  <span className="text-[10px] font-bold text-danger-500">
                    {members.length.toLocaleString("fa-IR")} شاگرد
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {members.map((member) => (
                    <Link
                      key={member.id}
                      href={`/members/${member.id}`}
                      className="group flex items-center gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/70 px-3.5 py-3 transition hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)]"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-neutral-400 shadow-sm">
                        <UserRound size={16} />
                      </span>
                      <span className="truncate text-xs font-black text-neutral-800">
                        {member.name}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
