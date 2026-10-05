"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronLeft, ClipboardCheck, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui";

/* برچسب هشدار شهریه؛ با قانون مشترک API ثبت هماهنگ است */
const TUITION_HINTS = {
  NO_PERIOD: "بدون شهریه",
  EXHAUSTED: "ظرفیت تمام",
};

/* لینک مستقیم به فرم حضور همان جلسه (تاریخ میلادی YYYY-MM-DD) */
function attendanceHref(item, member, isCoach = false) {
  // مربی به صفحه‌ی مدیریتی شاگرد دسترسی ندارد؛ مستقیم به فرم حضور و غیاب خودش می‌رود.
  if (isCoach) return "/coach/attendance";
  const scheduleId =
    item.scheduleId != null ? String(item.scheduleId) : String(item.scheduleKey || "").split(":")[1] || "";

  const params = new URLSearchParams({
    tab: "classes",
    panel: "attendance",
    attendanceClassId: String(item.classId || ""),
    attendanceDate: item.date || "",
    attendanceScheduleId: scheduleId,
    attendanceScheduleType: item.scheduleType || (item.classType === "GROUP" ? "CLASS" : "MEMBER"),
  });
  return `/members/${member.id}?${params.toString()}#workspace-${item.classId}`;
}

export default function AttendanceAlertsWidget({ isCoach = false }) {
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);

  const abortControllerRef = useRef(null);

  const load = useCallback(async (isSilent = false) => {
    if (isSilent) setIsRefreshing(true);
    else setLoading(true);
    setError("");

    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch("/api/attendances/pending", {
        cache: "no-store",
        signal: abortControllerRef.current.signal,
      });
      const data = await response.json();
      if (!response.ok || data?.success === false) {
        throw new Error(data?.error || "خطا در دریافت هشدارهای حضور و غیاب");
      }
      setPending(Array.isArray(data?.pending) ? data.pending : []);
    } catch (err) {
      if (err.name === "AbortError") return;
      console.error("Attendance alerts error:", err);
      setPending([]);
      setError(err?.message || "خطا در دریافت هشدارهای حضور و غیاب");
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
  const timeout = setTimeout(() => {
    void load();
  }, 0);

  const interval = setInterval(() => void load(true), 5 * 60 * 1000);

  return () => {
    clearTimeout(timeout);
    clearInterval(interval);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };
}, [load]);

  const totalMembers = pending.reduce((t, i) => t + (i.members?.length || 0), 0);
  const visible = showAll ? pending : pending.slice(0, 3);
  const isBusy = loading || isRefreshing;

  return (
    <section className="ui-card overflow-hidden" dir="rtl">
      {/* سربرگ کارت */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-soft)] px-5 py-4">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
              pending.length
                ? "bg-amber-500/10 text-amber-500"
                : "bg-emerald-500/10 text-emerald-500"
            }`}
          >
            {pending.length ? <ClipboardCheck size={20} /> : <CheckCircle2 size={20} />}
          </span>
          <div>
            <h2 className="text-base font-extrabold text-[var(--foreground)]">
              هشدارهای حضور و غیاب
            </h2>
            <p className="t-caption text-xs text-[var(--text-muted)] mt-0.5">
              {pending.length > 0
                ? `${pending.length.toLocaleString("fa-IR")} جلسه معوق (${totalMembers.toLocaleString("fa-IR")} شاگرد)`
                : "وضعیت به‌روز است"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={isBusy}
          aria-label="به‌روزرسانی هشدارهای حضور"
          className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-2 text-[var(--text-muted)] transition-all hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] disabled:opacity-50"
        >
          <RefreshCw size={15} className={isBusy ? "animate-spin" : ""} />
        </button>
      </div>

      {/* وضعیت لودینگ اسکلتی هماهنگ با تم */}
      {loading && !error && (
        <div className="p-5 space-y-3 animate-pulse">
          <div className="h-4 w-1/3 bg-[var(--surface-muted)] rounded"></div>
          <div className="h-10 w-full bg-[var(--surface-muted)] rounded-xl"></div>
          <div className="h-10 w-full bg-[var(--surface-muted)] rounded-xl"></div>
        </div>
      )}

      {/* وضعیت خطا */}
      {error && (
        <div className="m-4 rounded-xl bg-rose-500/10 border border-rose-500/20 px-4 py-3 text-xs font-semibold text-rose-500">
          {error}
        </div>
      )}

      {/* وضعیت بدون معوقه */}
      {!loading && !error && pending.length === 0 && (
        <div className="flex items-center justify-center gap-2 px-5 py-10 text-sm font-bold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 size={18} /> تمام امور ثبت شده و معوقه‌ای وجود ندارد.
        </div>
      )}

      {/* لیست جلسات معوقه */}
      {!loading && !error && pending.length > 0 && (
        <div className="divide-y divide-[var(--border-soft)]">
          {visible.map((item, index) => {
            const members = item.members || [];
            const isToday = item.dateLabel?.includes("امروز");
            const safeKey = item.scheduleKey || `${item.classId}-${item.date}-${index}`;

            return (
              <div
                key={safeKey}
                className="px-5 py-4 transition-colors hover:bg-[var(--surface-muted)]/50"
              >
                {/* ردیف بالا: برچسب تاریخ و تعداد شاگردان معوق */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      isToday
                        ? "bg-amber-500/15 text-amber-500 border border-amber-500/30"
                        : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                    }`}
                  >
                    {item.dateLabel}
                  </span>
                  <Badge variant="warning" className="text-[11px] py-0.5">
                    {members.length.toLocaleString("fa-IR")} شاگرد معوق
                  </Badge>
                </div>

                {/* عنوان کلاس، زمان و مربی */}
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-[var(--foreground)] truncate">
                    {item.classTitle}
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)] t-num flex items-center gap-2">
                    <span>{item.startTime || "—"} تا {item.endTime || "—"}</span>
                    {item.coachName && (
                      <>
                        <span className="inline-block w-1 h-1 rounded-full bg-[var(--border-soft)]" />
                        <span className="truncate">{item.coachName}</span>
                      </>
                    )}
                  </p>
                </div>

                {/* دکمه‌های ثبت حضور شاگردان */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {members.map((member) => {
                    const hint = TUITION_HINTS[member.tuitionStatus];
                    return (
                      <Link
                        key={member.id}
                        href={attendanceHref(item, member, isCoach)}
                        className="group inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-soft)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--foreground)] transition-all hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)] active:scale-95"
                      >
                        <span>{member.name}</span>
                        {hint && (
                          <span className="rounded bg-amber-500/15 px-1 py-0.5 text-[10px] font-bold text-amber-500">
                            {hint}
                          </span>
                        )}
                        <span className="text-[11px] font-bold text-[var(--primary)]">
                          ثبت
                        </span>
                        <ChevronLeft
                          size={12}
                          className="text-[var(--text-muted)] transition-transform group-hover:-translate-x-0.5 group-hover:text-[var(--primary)]"
                        />
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* دکمه نمایش بیشتر / کمتر */}
          {pending.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="w-full py-3 text-center text-xs font-bold text-[var(--primary)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              {showAll
                ? "نمایش جلسات کمتر"
                : `نمایش ${(pending.length - 3).toLocaleString("fa-IR")} جلسه معوق دیگر`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
